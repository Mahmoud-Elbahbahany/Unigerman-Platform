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

    mime_type = detect_mime_from_bytes(file_bytes)
    if mime_type:
        if mime_type in ("image/jpeg", "image/png"):
            import io

            try:
                from PIL import Image, UnidentifiedImageError
            except ImportError:
                Image = None
                UnidentifiedImageError = Exception

            if Image is not None:
                Image.MAX_IMAGE_PIXELS = 25_000_000
                try:
                    with Image.open(io.BytesIO(file_bytes)) as img:
                        img.verify()
                except (UnidentifiedImageError, Image.DecompressionBombError, OSError) as exc:
                    raise ValidationError("Invalid or corrupted image file.") from exc
        return mime_type

    # Reject disallowed masquerading formats at offset 0 (after stripping whitespace for text)
    stripped_head = file_bytes[:1024].lstrip().lower()
    for pattern in DISALLOWED_PATTERNS:
        if stripped_head.startswith(pattern.lower()) or file_bytes.startswith(pattern):
            raise ValidationError(
                "Disallowed file format detected (SVG, HTML, script, or executable)."
            )

    raise ValidationError("Unsupported file format. Only JPEG, PNG, and PDF files are accepted.")
