"""Document validation utility inspecting file magic bytes.

Adheres strictly to Constitution Principle I:
- Enforces strict 5 MB file size limit.
- Accepts JPEG, PNG, and PDF only.
- Strictly rejects SVG, HTML, scripts, and executable binaries.
"""

from django.core.exceptions import ValidationError

MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB = 5,242,880 bytes

MAGIC_SIGNATURES = {
    "image/jpeg": [b"\xff\xd8\xff"],
    "image/png": [b"\x89PNG\r\n\x1a\n"],
    "application/pdf": [b"%PDF-"],
}

DISALLOWED_PATTERNS = [
    b"<svg",
    b"<?xml",
    b"<!doctype html",
    b"<html",
    b"<script",
    b"\x7fELF",  # Linux ELF executable
    b"MZ",  # Windows PE executable
    b"#!",  # Script shebang
]


def detect_mime_from_bytes(file_bytes: bytes) -> str | None:
    """Detect permitted MIME type based on header magic bytes."""
    if not file_bytes:
        return None

    for mime_type, signatures in MAGIC_SIGNATURES.items():
        for sig in signatures:
            if file_bytes.startswith(sig):
                return mime_type
    return None


def validate_document_bytes(file_bytes: bytes, filename: str = "") -> str:
    """Validate document binary bytes against size and magic byte constraints.

    Returns the validated MIME type string.
    Raises ValidationError if constraints are violated.
    """
    if not file_bytes:
        raise ValidationError("File content cannot be empty.")

    file_size = len(file_bytes)
    if file_size > MAX_UPLOAD_SIZE_BYTES:
        raise ValidationError(
            f"File size exceeds maximum limit of 5 MB ({file_size} bytes provided)."
        )

    # Check for disallowed masquerading payload patterns
    header_preview = file_bytes[:1024].lower()
    for pattern in DISALLOWED_PATTERNS:
        if pattern.lower() in header_preview:
            raise ValidationError(
                "Disallowed file format detected (SVG, HTML, script, or executable)."
            )

    mime_type = detect_mime_from_bytes(file_bytes)
    if not mime_type:
        raise ValidationError(
            "Unsupported file format. Only JPEG, PNG, and PDF files are accepted."
        )

    return mime_type
