"""Build Content-Disposition values that cannot inject extra headers."""

import re

_UNSAFE = re.compile(r"[^A-Za-z0-9._ -]")


def content_disposition(kind: str, filename: str) -> str:
    """Return an attachment or inline disposition with a single safe filename."""
    disposition = kind if kind in {"inline", "attachment"} else "attachment"
    base = (filename or "document").replace("\\", "/").split("/")[-1]
    cleaned = _UNSAFE.sub("_", base.replace("\r", "").replace("\n", "").replace('"', ""))
    cleaned = cleaned.strip(" .") or "document"
    return f'{disposition}; filename="{cleaned}"'
