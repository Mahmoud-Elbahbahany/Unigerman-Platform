"""Tests for database backup and disaster recovery restore scripts."""

import gzip
import os
import subprocess
from pathlib import Path

import pytest


def get_scripts_dir() -> Path:
    candidates = [
        Path(__file__).resolve().parent.parent.parent / "scripts",
        Path(__file__).resolve().parent.parent / "scripts",
        Path("/app/scripts"),
    ]
    for c in candidates:
        if c.exists():
            return c
    return candidates[0]


def test_backup_script_creates_valid_compressed_file(tmp_path):
    backup_script = get_scripts_dir() / "backup-db.sh"
    if not backup_script.exists():
        pytest.skip("backup-db.sh not found in runtime environment")
    assert backup_script.exists()

    env = os.environ.copy()
    env["BACKUP_DIR"] = str(tmp_path)
    env["BACKUP_RETENTION_DAYS"] = "30"

    result = subprocess.run([str(backup_script)], env=env, capture_output=True, text=True)
    assert result.returncode == 0, f"Script failed: {result.stderr}"

    # Verify backup file was generated
    dumps = list(tmp_path.glob("unigerman_backup_*.sql.gz"))
    assert len(dumps) >= 1

    latest_dump = dumps[0]
    # Verify file is valid gzip archive
    with gzip.open(latest_dump, "rb") as f:
        content = f.read()
    assert len(content) > 0


def test_restore_script_verifies_archive_integrity(tmp_path):
    restore_script = get_scripts_dir() / "restore-db.sh"
    if not restore_script.exists():
        pytest.skip("restore-db.sh not found in runtime environment")
    assert restore_script.exists()

    # Generate a dummy valid gzip file
    valid_archive = tmp_path / "unigerman_backup_20261125_120000.sql.gz"
    with gzip.open(valid_archive, "wb") as f:
        f.write(b"-- PostgreSQL schema restore drill\nSELECT 1;\n")

    env = os.environ.copy()
    env["BACKUP_DIR"] = str(tmp_path)

    result = subprocess.run(
        [str(restore_script), str(valid_archive)], env=env, capture_output=True, text=True
    )
    assert result.returncode == 0, f"Restore failed: {result.stderr}"
    assert "Archive integrity verified (checksum OK)" in result.stdout
