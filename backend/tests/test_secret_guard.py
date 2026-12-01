"""Production must not boot with the published development secret."""

import pytest
from django.core.exceptions import ImproperlyConfigured

from config.secret_guard import (
    INSECURE_DEFAULT_SECRET_KEY,
    reject_insecure_production_secret,
    running_under_test_runner,
)


def test_production_rejects_published_secret_key():
    with pytest.raises(ImproperlyConfigured):
        reject_insecure_production_secret(
            debug=False,
            secret_key=INSECURE_DEFAULT_SECRET_KEY,
            testing=False,
        )


def test_importing_pytest_does_not_count_as_a_test_runner():
    assert running_under_test_runner(["gunicorn", "config.wsgi:application"]) is False
    assert running_under_test_runner(["/usr/bin/pytest"]) is True
    assert running_under_test_runner(["manage.py", "test"]) is True


def test_debug_and_tests_may_use_published_secret_key():
    reject_insecure_production_secret(
        debug=True, secret_key=INSECURE_DEFAULT_SECRET_KEY, testing=False
    )
    reject_insecure_production_secret(
        debug=False, secret_key=INSECURE_DEFAULT_SECRET_KEY, testing=True
    )
