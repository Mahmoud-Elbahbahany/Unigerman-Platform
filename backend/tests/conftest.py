import pytest
from django.core.cache import cache


@pytest.fixture(autouse=True)
def clear_cache_between_tests():
    """Clear Redis cache before each test to ensure test isolation and prevent throttle leakage."""
    cache.clear()
    yield
    cache.clear()
