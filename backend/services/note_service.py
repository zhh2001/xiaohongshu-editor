import os
import logging
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import Note, Image
from schemas import NoteUpdate

logger = logging.getLogger(__name__)
UPLOAD_DIR = os.getenv("UPLOAD_DIR", "./uploads")


def _build_cover_url(note: Note) -> str | None:
    """根据 note.cover_image_id 从已加载的 images 中拼接封面图 URL。"""
    if not note.cover_image_id:
        return None
    for img in note.images:
        if img.id == note.cover_image_id:
            return f"/uploads/{img.filename}"
    return None


async def create_note(db: AsyncSession) -> Note:
    note = Note()
    db.add(note)
    await db.commit()
    await db.refresh(note)
    logger.info(f"Note created: {note.id}")
    return note


async def list_notes(db: AsyncSession) -> list[dict]:
    stmt = (
        select(Note)
        .options(selectinload(Note.images))
        .order_by(desc(Note.updated_at))
    )
    result = await db.execute(stmt)
    notes = result.scalars().all()

    return [
        {
            "id": n.id,
            "title": n.title,
            "updated_at": n.updated_at,
            "cover_image_url": _build_cover_url(n),
        }
        for n in notes
    ]


async def get_note(db: AsyncSession, note_id: str) -> Note | None:
    stmt = (
        select(Note)
        .where(Note.id == note_id)
        .options(selectinload(Note.images))
    )
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def update_note(db: AsyncSession, note_id: str, data: NoteUpdate) -> Note | None:
    note = await get_note(db, note_id)
    if not note:
        return None

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(note, key, value)

    await db.commit()
    await db.refresh(note)
    logger.info(f"Note updated: {note.id}")
    return note


async def delete_note(db: AsyncSession, note_id: str) -> bool:
    note = await get_note(db, note_id)
    if not note:
        return False

    # 删除物理文件
    for img in note.images:
        filepath = os.path.join(UPLOAD_DIR, img.filename)
        try:
            os.remove(filepath)
        except FileNotFoundError:
            pass

    await db.delete(note)
    await db.commit()
    logger.info(f"Note deleted: {note_id}")
    return True
