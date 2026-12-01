"""Build Content-Disposition values that cannot inject extra headers."""

import re
from urllib.parse import quote

_UNSAFE = re.compile(r"[^A-Za-z0-9._ -]")
_CONTROLS = re.compile(r"[\r\n\x00-\x1f\x7f]")


def content_disposition(kind: str, filename: str) -> str:
    """Return an attachment or inline disposition with a safe filename.

    ASCII names stay in filename=. Other characters are preserved in filename*
    so Arabic document names survive without breaking the header.
    """
    disposition = kind if kind in {"inline", "attachment"} else "attachment"
    base = _CONTROLS.sub("", (filename or "document")).replace("\\", "/").split("/")[-1]
    base = base.replace('"', "").strip(" .") or "document"
    ascii_name = _UNSAFE.sub("_", base).strip(" .") or "document"
    header = f'{disposition}; filename="{ascii_name}"'
    if ascii_name != base:
        header += f"; filename*=UTF-8''{quote(base, safe='.')}"
    return header
