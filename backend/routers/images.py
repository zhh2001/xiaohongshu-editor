from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from schemas import ReorderRequest, ImageResponse
from services import image_service

router = APIRouter(prefix="/api/notes/{note_id}/images", tags=["images"])


def _image_to_response(img) -> ImageResponse:
    return ImageResponse(
        id=img.id,
        note_id=img.note_id,
        filename=img.filename,
        original_name=img.original_name,
        sort_order=img.sort_order,
        is_ai_generated=img.is_ai_generated,
        ai_prompt=img.ai_prompt,
        width=img.width,
        height=img.height,
        created_at=img.created_at,
    )


@router.post("", status_code=201)
async def upload_image(
    note_id: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    # 校验
    image_service.validate_file(file)

    try:
        image = await image_service.save_uploaded_image(db, note_id, file)
    except ValueError as e:
        code = str(e)
        message_map = {
            "FILE_TYPE_NOT_ALLOWED": "不支持的文件类型，仅允许 jpg/png/webp",
            "FILE_TOO_LARGE": f"文件大小超过 {image_service.MAX_FILE_SIZE // 1024 // 1024}MB 限制",
            "IMAGE_COUNT_EXCEEDED": f"图片数量已达上限（{image_service.MAX_IMAGES} 张）",
        }
        raise HTTPException(
            status_code=400,
            detail={"code": code, "message": message_map.get(code, code)},
        )

    if image is None:
        raise HTTPException(
            status_code=404,
            detail={"code": "NOTE_NOT_FOUND", "message": "笔记不存在"},
        )

    return {"data": _image_to_response(image)}


@router.delete("/{image_id}", status_code=204)
async def delete_image(
    note_id: str,
    image_id: str,
    db: AsyncSession = Depends(get_db),
):
    deleted = await image_service.delete_image(db, note_id, image_id)
    if not deleted:
        raise HTTPException(
            status_code=404,
            detail={"code": "IMAGE_NOT_FOUND", "message": "图片不存在"},
        )


@router.put("/reorder")
async def reorder_images(
    note_id: str,
    body: ReorderRequest,
    db: AsyncSession = Depends(get_db),
):
    try:
        await image_service.reorder_images(db, note_id, body.image_ids)
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "VALIDATION_ERROR",
                "message": "image_ids 与当前笔记图片集合不一致",
            },
        )
    return {"data": None}
