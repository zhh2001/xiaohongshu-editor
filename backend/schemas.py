from pydantic import BaseModel, Field
from datetime import datetime


# ---- 笔记 ----

class NoteCreate(BaseModel):
    title: str = ""


class NoteUpdate(BaseModel):
    title: str | None = None
    content: str | None = None
    cover_image_id: str | None = None


class NoteListItem(BaseModel):
    id: str
    title: str
    updated_at: datetime
    cover_image_url: str | None = None


class NoteDetail(BaseModel):
    id: str
    title: str
    content: str | None
    cover_image_id: str | None
    created_at: datetime
    updated_at: datetime


# ---- 图片 ----

class ImageResponse(BaseModel):
    id: str
    note_id: str
    filename: str
    original_name: str
    sort_order: int
    is_ai_generated: bool
    ai_prompt: str | None
    width: int | None
    height: int | None
    created_at: datetime


class ReorderRequest(BaseModel):
    image_ids: list[str]


# ---- AI 生图 ----

class GenerateImageRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=500)
    aspect_ratio: str = "3:4"  # 1:1 / 3:4 / 4:3 / 9:16
    count: int = Field(default=2, ge=1, le=4)


class GeneratedImageItem(BaseModel):
    url: str
    width: int
    height: int


class GenerateImageResponse(BaseModel):
    images: list[GeneratedImageItem]


# ---- 组合响应 ----

class NoteDetailResponse(BaseModel):
    note: NoteDetail
    images: list[ImageResponse]


class DataResponse(BaseModel):
    data: NoteDetailResponse | NoteListItem | list[NoteListItem] | ImageResponse | GenerateImageResponse | None
