"""Bounded classification of external source errors; no raw signed URLs or titles in logs."""
from __future__ import annotations
import re

EXIT_REASONS={20:"bilibili_access_denied",21:"bilibili_unavailable",22:"bilibili_transport",23:"bilibili_tool",24:"bilibili_unknown",25:"bilibili_invalid_media"}
PROVIDER_STOP={"bilibili_access_denied","bilibili_tool"}
PERMANENT_SOURCE={"bilibili_unavailable"}  # denial may include temporary rate-limiting; preserve bounded backoff

def classify_bbdown(log: str, *, timed_out: bool=False) -> int:
    # Exact HTTP status context, not arbitrary digits in titles or URLs.
    if re.search(r"(?:HTTP(?:Error)?|response status code|status(?: code)?|错误码|状态码)\s*[:=]?\s*(?:401|403|412|429|451)\b|(?:401 Unauthorized|403 Forbidden|412 Precondition Failed|429 Too Many Requests)|风控|访问受限|安全验证|login required|sign in to",log,re.I):
        return 20
    if re.search(r"(?:HTTP(?:Error)?|response status code|status(?: code)?)\s*[:=]?\s*(?:404|410)\b|稿件不可见|视频不存在|视频已删除|video (?:is )?(?:unavailable|not found)",log,re.I):
        return 21
    if re.search(r"ffmpeg.{0,80}(?:not found|找不到|不存在)|hostfxr|framework.{0,80}not found|runtime.{0,80}not found",log,re.I):
        return 23
    if timed_out or re.search(r"timed out|timeout|TaskCanceledException|SocketException|connection (?:reset|refused|closed)|network is unreachable|超时|连接失败|(?:HTTP(?:Error)?|response status code|status(?: code)?)\s*[:=]?\s*5\d\d\b",log,re.I):
        return 22
    return 24

def failure_reason(code: int) -> str:
    return EXIT_REASONS.get(code,"download")

def stop_provider(reason: str, consecutive_transport: int) -> bool:
    return reason in PROVIDER_STOP or (reason=="bilibili_transport" and consecutive_transport>=2)


def retry_cooldown_hours(attempts: int, reason: str) -> int:
    """Keep the existing 3-attempt ceiling; do not retry denial immediately."""
    delay=(6,24,72)[min(max(attempts,1)-1,2)]
    return max(delay,24) if reason=="bilibili_access_denied" else delay
