from django.http import HttpResponse

from catalog.infrastructure.cache import CatalogCacheService
from inquiries.application.build_sitemap import build_sitemap_xml

SITEMAP_KEY = "unigerman:catalog:sitemap:xml"


def sitemap_xml(_request):
    document = CatalogCacheService.get_or_set(SITEMAP_KEY, build_sitemap_xml)
    return HttpResponse(document, content_type="application/xml")
