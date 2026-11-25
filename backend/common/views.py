"""Views for common infrastructure and health monitoring."""

from django.core.cache import cache
from django.db import connection
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from common.serializers import HealthCheckSerializer


class HealthCheckView(APIView):
    """Public health check endpoint at /api/health/.

    Validates database connectivity via PgBouncer and Redis ping.
    Per spec.md FR-005 and contracts/health-check.json:
    - HTTP 200 returned if both database and Redis are operational.
    - HTTP 503 returned if either dependency fails.
    - JSON payload contains strictly status, database_connected, and redis_connected.
    """

    permission_classes = [AllowAny]
    serializer_class = HealthCheckSerializer

    def get(self, request, *args, **kwargs):
        db_connected = False
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1;")
                row = cursor.fetchone()
                if row and row[0] == 1:
                    db_connected = True
        except Exception:
            db_connected = False

        redis_connected = False
        try:
            cache.set("unigerman_health_probe", "ok", timeout=5)
            val = cache.get("unigerman_health_probe")
            if val == "ok":
                redis_connected = True
        except Exception:
            redis_connected = False

        is_healthy = db_connected and redis_connected
        response_status = status.HTTP_200_OK if is_healthy else status.HTTP_503_SERVICE_UNAVAILABLE

        data = {
            "status": "healthy" if is_healthy else "unhealthy",
            "database_connected": db_connected,
            "redis_connected": redis_connected,
        }

        serializer = self.serializer_class(data=data)
        serializer.is_valid(raise_exception=True)
        return Response(serializer.data, status=response_status)
