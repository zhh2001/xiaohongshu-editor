import uuid
import datetime
from sqlalchemy import Column, String, Integer, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import DeclarativeBase, relationship


class Base(DeclarativeBase):
    pass


class Note(Base):
    __tablename__ = "notes"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    title = Column(String, default="")
    content = Column(Text, nullable=True)  # Tiptap JSON 字符串
    cover_image_id = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(
        DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow
    )

    images = relationship(
        "Image",
        back_populates="note",
        cascade="all, delete-orphan",
        order_by="Image.sort_order",
    )


class Image(Base):
    __tablename__ = "images"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    note_id = Column(
        String, ForeignKey("notes.id", ondelete="CASCADE"), nullable=False
    )
    filename = Column(String, nullable=False)  # 服务器上的 UUID 文件名
    original_name = Column(String, nullable=False)  # 用户上传时的原始文件名
    sort_order = Column(Integer, default=0)
    is_ai_generated = Column(Boolean, default=False)
    ai_prompt = Column(String, nullable=True)
    width = Column(Integer, nullable=True)
    height = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    note = relationship("Note", back_populates="images")
