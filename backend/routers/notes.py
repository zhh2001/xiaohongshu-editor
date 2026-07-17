from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from schemas import NoteCreate, NoteUpdate, NoteDetail, NoteListItem, NoteDetailResponse, ImageResponse
from services import note_service

router = APIRouter(prefix="/api/notes", tags=["notes"])


def _note_to_detail(note) -> NoteDetail:
    return NoteDetail(
        id=note.id,
        title=note.title,
        content=note.content,
        cover_image_id=note.cover_image_id,
        created_at=note.created_at,
        updated_at=note.updated_at,
    )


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
async def create_note(db: AsyncSession = Depends(get_db)):
    note = await note_service.create_note(db)
    return {"data": _note_to_detail(note)}


@router.get("")
async def list_notes(db: AsyncSession = Depends(get_db)):
    items = await note_service.list_notes(db)
    return {"data": items}


@router.get("/{note_id}")
async def get_note(note_id: str, db: AsyncSession = Depends(get_db)):
    note = await note_service.get_note(db, note_id)
    if not note:
        raise HTTPException(status_code=404, detail={"code": "NOTE_NOT_FOUND", "message": "笔记不存在"})

    return {
        "data": {
            "note": _note_to_detail(note),
            "images": [_image_to_response(img) for img in note.images],
        }
    }


@router.put("/{note_id}")
async def update_note(note_id: str, body: NoteUpdate, db: AsyncSession = Depends(get_db)):
    note = await note_service.update_note(db, note_id, body)
    if not note:
        raise HTTPException(status_code=404, detail={"code": "NOTE_NOT_FOUND", "message": "笔记不存在"})
    return {"data": _note_to_detail(note)}


@router.delete("/{note_id}", status_code=204)
async def delete_note(note_id: str, db: AsyncSession = Depends(get_db)):
    deleted = await note_service.delete_note(db, note_id)
    if not deleted:
        raise HTTPException(status_code=404, detail={"code": "NOTE_NOT_FOUND", "message": "笔记不存在"})
