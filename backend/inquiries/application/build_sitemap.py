from datetime import UTC, datetime
from xml.sax.saxutils import escape

from catalog.application.public_listings import list_active_products

STATIC_PATHS = (
    "/en",
    "/ar",
    "/en/courses",
    "/ar/courses",
    "/en/about",
    "/ar/about",
    "/en/partnerships",
    "/ar/partnerships",
    "/en/contact",
    "/ar/contact",
    "/en/services",
    "/ar/services",
    "/en/refund-policy",
    "/ar/refund-policy",
    "/en/privacy-policy",
    "/ar/privacy-policy",
    "/en/terms",
    "/ar/terms",
)


def build_sitemap_xml(origin: str = "https://unigerman.education") -> str:
    origin = origin.rstrip("/")
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    stamp = datetime.now(UTC).date().isoformat()
    for path in STATIC_PATHS:
        lines.append(_entry(origin, path, stamp))
    for product in list_active_products():
        lastmod = product.created_at.date().isoformat() if product.created_at else stamp
        for lang in ("en", "ar"):
            lines.append(_entry(origin, f"/{lang}/products/{product.slug}", lastmod))
    lines.append("</urlset>")
    return "\n".join(lines)


def _entry(origin: str, path: str, lastmod: str) -> str:
    loc = escape(f"{origin}{path}")
    return f"<url><loc>{loc}</loc><lastmod>{lastmod}</lastmod></url>"
