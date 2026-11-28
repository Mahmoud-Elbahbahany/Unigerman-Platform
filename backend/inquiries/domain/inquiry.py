"""Inquiry value rules. No Django imports."""

import re

BRANCHES = ("new-cairo", "maadi")
STATUSES = ("new", "contacted", "closed")
ALLOWED_TRANSITIONS = {"new": "contacted", "contacted": "closed"}
PHONE_RE = re.compile(r"^(?:\+20|0)?1[0125]\d{8}$")


def normalize_phone(raw: str) -> str:
    compact = re.sub(r"[\s-]", "", raw or "")
    if not PHONE_RE.fullmatch(compact):
        raise ValueError("invalid phone")
    if compact.startswith("+20"):
        compact = compact[3:]
    if not compact.startswith("0"):
        compact = f"0{compact}"
    return compact


def validate_message(message: str) -> str:
    text = (message or "").strip()
    if not 20 <= len(text) <= 2000:
        raise ValueError("invalid message")
    return text


def validate_name(name: str) -> str:
    text = (name or "").strip()
    if not 2 <= len(text) <= 120:
        raise ValueError("invalid name")
    return text
