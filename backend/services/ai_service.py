import os
import json
import hashlib
import hmac
import logging
import asyncio
from datetime import datetime, timezone

import httpx

logger = logging.getLogger(__name__)

# ---- 环境变量 ----
AI_API_KEY = os.getenv("AI_API_KEY", "").strip()
AI_SECRET_KEY = os.getenv("AI_SECRET_KEY", "").strip()
AI_API_ENDPOINT = os.getenv("AI_API_ENDPOINT", "https://visual.volcengineapi.com").strip()
REGION = "cn-north-1"
SERVICE = "cv"
VERSION = "2022-08-31"
REQ_KEY = "jimeng_t2i_v31"  # 即梦文生图 3.1

# ---- 比例 → 尺寸映射（即梦 3.1 默认 1328×1328） ----
ASPECT_SIZE_MAP = {
    "1:1": (1328, 1328),
    "3:4": (996, 1328),
    "4:3": (1328, 996),
    "9:16": (744, 1328),
}

# ---- Mock 数据 ----
MOCK_IMAGES = [
    {"url": "https://picsum.photos/996/1328", "width": 996, "height": 1328},
    {"url": "https://picsum.photos/997/1328", "width": 996, "height": 1328},
    {"url": "https://picsum.photos/998/1328", "width": 996, "height": 1328},
    {"url": "https://picsum.photos/999/1328", "width": 996, "height": 1328},
]


def _sign(key: bytes, msg: str) -> bytes:
    return hmac.new(key, msg.encode("utf-8"), hashlib.sha256).digest()


def _sha256_hex(data: str) -> str:
    return hashlib.sha256(data.encode("utf-8")).hexdigest()


def _build_auth_headers(method: str, query: str, body: str) -> dict:
    """构建火山引擎 SigV4 签名头。"""
    now = datetime.now(timezone.utc)
    x_date = now.strftime("%Y%m%dT%H%M%SZ")
    short_date = now.strftime("%Y%m%d")

    # Canonical request
    canonical_uri = "/"
    canonical_querystring = query
    canonical_headers = (
        f"content-type:application/json\n"
        f"host:visual.volcengineapi.com\n"
        f"x-date:{x_date}\n"
    )
    signed_headers = "content-type;host;x-date"
    payload_hash = _sha256_hex(body)

    canonical_request = (
        f"{method}\n"
        f"{canonical_uri}\n"
        f"{canonical_querystring}\n"
        f"{canonical_headers}\n"
        f"{signed_headers}\n"
        f"{payload_hash}"
    )

    # String to sign
    credential_scope = f"{short_date}/{REGION}/{SERVICE}/request"
    string_to_sign = (
        f"HMAC-SHA256\n"
        f"{x_date}\n"
        f"{credential_scope}\n"
        f"{_sha256_hex(canonical_request)}"
    )

    # Signature
    k_date = _sign(("VOLC-SECRET-KEY" + AI_SECRET_KEY).encode("utf-8"), short_date)
    k_region = _sign(k_date, REGION)
    k_service = _sign(k_region, SERVICE)
    k_signing = _sign(k_service, "request")
    signature = hmac.new(k_signing, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()

    authorization = (
        f"HMAC-SHA256 "
        f"Credential={AI_API_KEY}/{credential_scope}, "
        f"SignedHeaders={signed_headers}, "
        f"Signature={signature}"
    )

    return {
        "Content-Type": "application/json",
        "X-Date": x_date,
        "Authorization": authorization,
    }


async def _submit_task(prompt: str, width: int, height: int) -> str:
    """提交文生图任务，返回 task_id。"""
    query = f"Action=CVSync2AsyncSubmitTask&Version={VERSION}"
    body = json.dumps({
        "req_key": REQ_KEY,
        "prompt": prompt,
        "width": width,
        "height": height,
        "return_url": True,
    })
    headers = _build_auth_headers("POST", query, body)

    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.post(
            f"{AI_API_ENDPOINT}/?{query}",
            content=body,
            headers=headers,
        )
        data = resp.json()
        logger.info(f"Submit task response: {resp.status_code}")

        if resp.status_code != 200:
            raise RuntimeError(f"API error: {data}")

        task_id = data.get("data", {}).get("task_id", "")
        if not task_id:
            raise RuntimeError(f"No task_id in response: {data}")
        return task_id


async def _poll_result(task_id: str) -> list[dict]:
    """轮询任务结果，返回图片列表。"""
    query = f"Action=CVSync2AsyncGetResult&Version={VERSION}"
    body = json.dumps({
        "req_key": REQ_KEY,
        "task_id": task_id,
    })

    async with httpx.AsyncClient(timeout=15) as client:
        for attempt in range(15):  # 最多 30 秒（每 2 秒一次）
            await asyncio.sleep(2)
            headers = _build_auth_headers("POST", query, body)
            resp = await client.post(
                f"{AI_API_ENDPOINT}/?{query}",
                content=body,
                headers=headers,
            )
            data = resp.json()
            status = data.get("data", {}).get("status", "")

            if status == "done":
                image_urls = data.get("data", {}).get("image_urls", [])
                if not image_urls:
                    raise RuntimeError("No images in response")
                return [
                    {"url": url, "width": 0, "height": 0}
                    for url in image_urls
                ]
            elif status in ("failed", "error"):
                raise RuntimeError(f"Task failed: {data}")
            # else: still running, continue polling

    raise TimeoutError("AI 生图超时（30 秒）")


async def generate_images(
    prompt: str,
    aspect_ratio: str = "3:4",
    count: int = 2,
) -> list[dict]:
    """文生图：调火山引擎即梦 3.1，返回 [{url, width, height}]。"""

    # Mock 模式：无 Secret Key 时用假数据
    if not AI_SECRET_KEY:
        logger.warning("AI_SECRET_KEY not set — using mock data")
        await asyncio.sleep(1.5)
        return MOCK_IMAGES[:count]

    width, height = ASPECT_SIZE_MAP.get(aspect_ratio, (996, 1328))

    # 即梦 3.1 是异步接口：提交 → 轮询
    task_id = await _submit_task(prompt, width, height)
    logger.info(f"Task submitted: {task_id}")

    results = await _poll_result(task_id)
    return results[:count]
