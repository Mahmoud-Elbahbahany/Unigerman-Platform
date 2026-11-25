"""Tests for DocumentVault binary persistence, magic byte validation, and size limits."""

import pytest
from django.core.exceptions import ValidationError

from common.models import DocumentVaultRecord
from common.validators import validate_document_bytes

# Sample magic byte signatures
SAMPLE_JPEG = b"\xff\xd8\xff\xe0\x00\x10JFIF" + b"\x00" * 50
SAMPLE_PNG = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR" + b"\x00" * 50
SAMPLE_PDF = b"%PDF-1.7\n1 0 obj\n<<>>\nendobj" + b"\x00" * 50

SAMPLE_SVG = b"<svg xmlns='http://www.w3.org/2000/svg'><circle r='50'/></svg>"
SAMPLE_HTML = b"<!DOCTYPE html><html><body><h1>Injected</h1></body></html>"
SAMPLE_ELF = b"\x7fELF\x02\x01\x01\x00" + b"\x00" * 50
SAMPLE_PE = b"MZ\x90\x00\x03\x00\x00\x00" + b"\x00" * 50


def test_valid_document_formats_accepted():
    assert validate_document_bytes(SAMPLE_JPEG, "photo.jpg") == "image/jpeg"
    assert validate_document_bytes(SAMPLE_PNG, "chart.png") == "image/png"
    assert validate_document_bytes(SAMPLE_PDF, "passport.pdf") == "application/pdf"


def test_file_exceeding_5mb_rejected():
    oversized_data = b"%PDF-1.4 " + (b"A" * (5 * 1024 * 1024 + 10))
    with pytest.raises(ValidationError, match="exceeds maximum limit of 5 MB"):
        validate_document_bytes(oversized_data, "large.pdf")


def test_disallowed_formats_rejected():
    with pytest.raises(ValidationError, match="Disallowed file format detected"):
        validate_document_bytes(SAMPLE_SVG, "vector.svg")

    with pytest.raises(ValidationError, match="Disallowed file format detected"):
        validate_document_bytes(SAMPLE_HTML, "page.html")

    with pytest.raises(ValidationError, match="Disallowed file format detected"):
        validate_document_bytes(SAMPLE_ELF, "payload.bin")

    with pytest.raises(ValidationError, match="Disallowed file format detected"):
        validate_document_bytes(SAMPLE_PE, "malware.exe")


def test_unknown_magic_bytes_rejected():
    random_bytes = b"UNKNOWN_FILE_HEADER_DATA_1234567890"
    with pytest.raises(ValidationError, match="Unsupported file format"):
        validate_document_bytes(random_bytes, "random.xyz")


@pytest.mark.django_db
def test_document_vault_record_persistence():
    validated_mime = validate_document_bytes(SAMPLE_PDF, "student_passport.pdf")

    record = DocumentVaultRecord.objects.create(
        document_type="PASSPORT",
        filename="student_passport.pdf",
        mime_type=validated_mime,
        file_size_bytes=len(SAMPLE_PDF),
        file_data=SAMPLE_PDF,
    )

    persisted = DocumentVaultRecord.objects.get(id=record.id)
    assert persisted.filename == "student_passport.pdf"
    assert persisted.document_type == "PASSPORT"
    assert persisted.mime_type == "application/pdf"
    assert bytes(persisted.file_data) == SAMPLE_PDF
    assert persisted.file_size_bytes == len(SAMPLE_PDF)
