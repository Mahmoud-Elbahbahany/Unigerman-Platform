"""Document binary validation adapter for Authentication bounded context.

Adheres to:
- Constitution Principle I: 5 MB bytea cap, JPEG/PNG/PDF magic byte validation
- Rejecting SVG, HTML, script, and executable binaries
"""

from authentication.domain.exceptions import DocumentSizeLimitExceededError, InvalidFileTypeError
from common.validators import MAX_UPLOAD_SIZE_BYTES, validate_document_bytes


def validate_uploaded_document(file_bytes: bytes, filename: str = "") -> str:
    """Validate uploaded document bytes.

    Returns:
        str: Validated MIME type ('image/jpeg', 'image/png', 'application/pdf')

    Raises:
        DocumentSizeLimitExceededError: If file exceeds 5 MB.
        InvalidFileTypeError: If file is empty, has invalid magic bytes, or contains disallowed patterns.
    """
    if not file_bytes:
        raise InvalidFileTypeError("File content cannot be empty.")

    if len(file_bytes) > MAX_UPLOAD_SIZE_BYTES:
        raise DocumentSizeLimitExceededError(
            f"File size exceeds maximum limit of 5 MB ({len(file_bytes)} bytes provided)."
        )

    try:
        mime_type = validate_document_bytes(file_bytes, filename=filename)
        return mime_type
    except Exception as e:
        raise InvalidFileTypeError(str(e)) from e
