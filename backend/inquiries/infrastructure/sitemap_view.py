from django.http import HttpResponse

from inquiries.infrastructure.sitemap_cache import get_sitemap_xml


def sitemap_xml(_request):
    return HttpResponse(get_sitemap_xml(), content_type="application/xml")
