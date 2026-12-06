"""Dev staff seeding is refused outside DEBUG and grants the advisor group only."""

import pytest
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.core.management.base import CommandError

from authentication.infrastructure.models import User


@pytest.mark.django_db
def test_seed_dev_staff_refuses_when_debug_is_false(settings, monkeypatch):
    settings.DEBUG = False
    monkeypatch.setenv("DEV_STAFF_PASSWORD", "StaffPassword123!")
    monkeypatch.setenv("DEV_SUPERUSER_PASSWORD", "SuperPassword123!")
    with pytest.raises(CommandError):
        call_command("seed_dev_staff")
    assert User.objects.filter(email="dev.staff@unigerman.test").count() == 0


@pytest.mark.django_db
def test_seed_dev_staff_creates_group_without_audit_edit(settings, monkeypatch):
    settings.DEBUG = True
    monkeypatch.setenv("DEV_STAFF_PASSWORD", "StaffPassword123!")
    monkeypatch.setenv("DEV_SUPERUSER_PASSWORD", "SuperPassword123!")
    call_command("seed_dev_staff")
    staff = User.objects.get(email="dev.staff@unigerman.test")
    assert staff.is_staff and not staff.is_superuser
    group = Group.objects.get(name="Staff Advisor")
    codenames = set(group.permissions.values_list("codename", flat=True))
    assert "change_order" in codenames
    assert "change_inquiry" in codenames
    assert "change_user" in codenames
    assert "add_user" not in codenames
    assert "change_auditlogentry" not in codenames
    assert User.objects.get(email="dev.superuser@unigerman.test").is_superuser
