import os
import uuid
import logging
from pathlib import Path

from fastapi import UploadFile
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import Note, Image

logger = logging.getLogger(__name__)
UPLOAD_DIR = os.getenv("UPLOAD_DIR", "./uploads")

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB
MAX_IMAGES = 18


def validate_file(file: UploadFile) -> None:
    """校验上传文件类型和大小，不合法时抛出 ValueError。"""
    ext = Path(file.filename).suffix.lower() if file.filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError("FILE_TYPE_NOT_ALLOWED")
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise ValueError("FILE_TYPE_NOT_ALLOWED")


async def get_image_count(db: AsyncSession, note_id: str) -> int:
    stmt = select(func.count()).select_from(Image).where(Image.note_id == note_id)
    result = await db.execute(stmt)
    return result.scalar() or 0


async def save_uploaded_image(
    db: AsyncSession, note_id: str, file: UploadFile
) -> Image | None:
    # 检查笔记存在
    note = await db.get(Note, note_id)
    if not note:
        return None

    # 读取内容并校验大小
    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE:
        raise ValueError("FILE_TOO_LARGE")

    # 数量上限
    current_count = await get_image_count(db, note_id)
    if current_count >= MAX_IMAGES:
        raise ValueError("IMAGE_COUNT_EXCEEDED")

    # 生成文件名
    ext = Path(file.filename).suffix.lower() if file.filename else ".png"
    filename = f"{uuid.uuid4().hex}{ext}"
    filepath = os.path.join(UPLOAD_DIR, filename)

    # 写入磁盘
    with open(filepath, "wb") as f:
        f.write(contents)

    # 确定 sort_order
    max_order_stmt = select(func.max(Image.sort_order)).where(
        Image.note_id == note_id
    )
    result = await db.execute(max_order_stmt)
    max_order = result.scalar()
    max_order = -1 if max_order is None else max_order

    image = Image(
        note_id=note_id,
        filename=filename,
        original_name=file.filename or "unknown",
        sort_order=max_order + 1,
    )
    db.add(image)
    await db.commit()
    await db.refresh(image)

    logger.info(f"Image saved: {image.id} ({filename}) for note {note_id}")
    return image


async def delete_image(db: AsyncSession, note_id: str, image_id: str) -> bool:
    image = await db.get(Image, image_id)
    if not image or image.note_id != note_id:
        return False

    # 如果是封面图，置空
    note = await db.get(Note, note_id)
    if note and note.cover_image_id == image_id:
        note.cover_image_id = None

    # 删除物理文件
    filepath = os.path.join(UPLOAD_DIR, image.filename)
    try:
        os.remove(filepath)
    except FileNotFoundError:
        pass

    await db.delete(image)
    await db.commit()
    logger.info(f"Image deleted: {image_id}")
    return True


async def reorder_images(
    db: AsyncSession, note_id: str, image_ids: list[str]
) -> bool:
    # 查该笔记所有图片
    stmt = select(Image).where(Image.note_id == note_id)
    result = await db.execute(stmt)
    images = result.scalars().all()

    existing_ids = {img.id for img in images}
    input_ids = set(image_ids)

    # 校验：集合必须一致
    if existing_ids != input_ids:
        raise ValueError("VALIDATION_ERROR")

    # 更新 sort_order
    for idx, iid in enumerate(image_ids):
        for img in images:
            if img.id == iid:
                img.sort_order = idx
                break

    await db.commit()
    logger.info(f"Images reordered for note {note_id}: {image_ids}")
    return True
