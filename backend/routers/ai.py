import logging
from fastapi import APIRouter, HTTPException

from schemas import GenerateImageRequest
from services import ai_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.post("/generate")
async def generate_image(body: GenerateImageRequest):
    try:
        images = await ai_service.generate_images(
            prompt=body.prompt,
            aspect_ratio=body.aspect_ratio,
            count=body.count,
        )
    except TimeoutError:
        logger.error(f"AI generation timed out for prompt: {body.prompt[:50]}...")
        raise HTTPException(
            status_code=504,
            detail={
                "code": "AI_GENERATION_TIMEOUT",
                "message": "AI 生图超时（30 秒），请重试",
            },
        )
    except Exception as e:
        logger.exception(f"AI generation failed: {e}")
        raise HTTPException(
            status_code=500,
            detail={
                "code": "AI_GENERATION_FAILED",
                "message": f"AI 生图失败: {e}",
            },
        )

    return {"data": {"images": images}}
