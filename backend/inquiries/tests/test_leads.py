"""Phase 1 unit tests for institutional leads validation and magic-byte validator."""

import pytest
from django.core.exceptions import ValidationError

from common.validators import validate_document_bytes


def test_magic_byte_validator_accepts_jpeg_with_embedded_xmp_xml():
    jpeg_with_xmp = b"\xff\xd8\xff\xe1\x00\x16Exif\x00\x00<?xml version='1.0'?><x:xmpmeta/>"
    assert validate_document_bytes(jpeg_with_xmp, "photo.jpg") == "image/jpeg"


def test_magic_byte_validator_accepts_pdf_with_embedded_mz_bytes():
    pdf_with_mz = b"%PDF-1.7\n1 0 obj\n(MZ#!<?xml)\nendobj\n"
    assert validate_document_bytes(pdf_with_mz, "cert.pdf") == "application/pdf"


def test_magic_byte_validator_rejects_svg_and_executables():
    with pytest.raises(ValidationError):
        validate_document_bytes(b"  <svg xmlns='http://www.w3.org/2000/svg'></svg>", "bad.svg")
    with pytest.raises(ValidationError):
        validate_document_bytes(b"MZ\x90\x00\x03\x00", "bad.exe")
