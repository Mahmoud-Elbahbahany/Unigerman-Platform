"""Tests for public health check endpoint /api/health/."""

from unittest.mock import patch

import pytest
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
def test_health_check_healthy(api_client):
    url = reverse("common:health-check")
    with (
        patch("django.core.cache.cache.set", return_value=True),
        patch("django.core.cache.cache.get", return_value="ok"),
    ):
        response = api_client.get(url)

    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    assert data == {
        "status": "healthy",
        "database_connected": True,
        "redis_connected": True,
    }


@pytest.mark.django_db
def test_health_check_database_failure(api_client):
    url = reverse("common:health-check")
    with (
        patch("django.db.connection.cursor", side_effect=Exception("Database down")),
        patch("django.core.cache.cache.set", return_value=True),
        patch("django.core.cache.cache.get", return_value="ok"),
    ):
        response = api_client.get(url)

    assert response.status_code == status.HTTP_503_SERVICE_UNAVAILABLE
    data = response.json()
    assert data == {
        "status": "unhealthy",
        "database_connected": False,
        "redis_connected": True,
    }


@pytest.mark.django_db
def test_health_check_redis_failure(api_client):
    url = reverse("common:health-check")
    with patch("django.core.cache.cache.set", side_effect=Exception("Redis down")):
        response = api_client.get(url)

    assert response.status_code == status.HTTP_503_SERVICE_UNAVAILABLE
    data = response.json()
    assert data == {
        "status": "unhealthy",
        "database_connected": True,
        "redis_connected": False,
    }
