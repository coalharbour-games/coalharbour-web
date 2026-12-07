"""public/sitemap.xml, listing the canonical address of every page search engines may index."""

import re

from .common import PUBLIC, SITE, esc, write_if_changed

_CANONICAL = re.compile(r'<link rel="canonical" href="([^"]+)">')
_NOINDEX = re.compile(r'<meta name="robots" content="[^"]*noindex')
PATH = PUBLIC / "sitemap.xml"


def addresses(pages):
    found = set()
    for page in pages:
        m = _CANONICAL.search(page)
        if m and not _NOINDEX.search(page):
            found.add(m.group(1))
    return sorted(found, key=lambda url: (url != SITE + "/", url))


def write(urls):
    entries = "".join(f"  <url><loc>{esc(url)}</loc></url>\n" for url in urls)
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{entries}</urlset>\n"
    )
    return write_if_changed(PATH, xml)
