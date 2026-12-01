"""Common middleware: unified ContextVar correlation (request_id, client_ip, actor_id)."""

import contextvars
import uuid

from authentication.infrastructure.middleware import StaffIPDefenseMiddleware
from common.ip import get_client_ip

StaffIPAllowlistMiddleware = StaffIPDefenseMiddleware

request_id_var: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="")
client_ip_var: contextvars.ContextVar[str] = contextvars.ContextVar("client_ip", default="")
actor_id_var: contextvars.ContextVar[str] = contextvars.ContextVar("actor_id", default="")


class RequestCorrelationMiddleware:
    """Attach per-request X-Request-ID, client_ip, and actor_id ContextVars, reset in finally."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        req_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        ip = get_client_ip(request)
        user = getattr(request, "user", None)
        actor = str(user.id) if (user and getattr(user, "is_authenticated", False)) else ""

        t_req = request_id_var.set(req_id)
        t_ip = client_ip_var.set(ip)
        t_actor = actor_id_var.set(actor)
        request.request_id = req_id
        try:
            response = self.get_response(request)
            response["X-Request-ID"] = req_id
            return response
        finally:
            request_id_var.reset(t_req)
            client_ip_var.reset(t_ip)
            actor_id_var.reset(t_actor)


__all__ = [
    "RequestCorrelationMiddleware",
    "StaffIPAllowlistMiddleware",
    "actor_id_var",
    "client_ip_var",
    "request_id_var",
]
