"""Centralized trusted-proxy client IP extraction."""

from __future__ import annotations

import ipaddress
from functools import lru_cache

from django.conf import settings


@lru_cache(maxsize=8)
def _parse_trusted_networks(
    entries: tuple[str, ...],
) -> tuple[ipaddress.IPv4Network | ipaddress.IPv6Network, ...]:
    networks = []
    for raw in entries:
        entry = raw.strip()
        if not entry:
            continue
        try:
            networks.append(ipaddress.ip_network(entry, strict=False))
        except ValueError:
            continue
    return tuple(networks)


def _is_trusted_proxy(ip_str: str) -> bool:
    if not ip_str:
        return False
    try:
        ip_obj = ipaddress.ip_address(ip_str.strip())
    except ValueError:
        return False
    configured = tuple(
        getattr(
            settings,
            "TRUSTED_PROXY_IPS",
            ("127.0.0.1", "::1", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"),
        )
    )
    return any(ip_obj in net for net in _parse_trusted_networks(configured))


def get_client_ip(request) -> str:
    """Return the verified client IP address.

    Only trusts ``X-Real-IP`` or the rightmost untrusted hop in ``X-Forwarded-For``
    when ``REMOTE_ADDR`` belongs to ``settings.TRUSTED_PROXY_IPS``.
    """
    remote_addr = (request.META.get("REMOTE_ADDR") or "").strip()
    if not _is_trusted_proxy(remote_addr):
        return remote_addr or "0.0.0.0"

    x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if x_forwarded_for:
        hops = [hop.strip() for hop in x_forwarded_for.split(",") if hop.strip()]
        for hop in reversed(hops):
            try:
                ipaddress.ip_address(hop)
            except ValueError:
                continue
            if not _is_trusted_proxy(hop):
                return hop
        if hops:
            return hops[0]

    x_real_ip = (request.META.get("HTTP_X_REAL_IP") or "").strip()
    if x_real_ip:
        try:
            ipaddress.ip_address(x_real_ip)
            return x_real_ip
        except ValueError:
            pass

    return remote_addr or "0.0.0.0"
