from django.core.cache import cache

from inquiries.application.build_sitemap import build_sitemap_xml

KEY = "unigerman:catalog:sitemap:xml"
TTL = 60 * 60 * 24


def get_sitemap_xml() -> str:
    cached = cache.get(KEY)
    if isinstance(cached, str):
        return cached
    document = build_sitemap_xml()
    cache.set(KEY, document, TTL)
    return document
