"""Links from data/links.json: fills hrefs and hides whatever needs a missing link.

In the HTML:
  data-link="steam"           the build sets href to that link
  data-needs="steam"          hidden while the link is empty
  data-needs="!steam"         hidden once the link is filled in
  data-needs="steam game"     hidden unless all of them hold
"""

from .common import BuildError, esc, get_attr, read_json, rewrite_tags, set_attr

SINGLE = ("discord", "steam", "press_kit", "game")


def load():
    links = read_json("links.json")
    for key in SINGLE:
        value = links.get(key)
        if not isinstance(value, str):
            raise BuildError(f'data/links.json: "{key}" must be text, use "" when there is no link')
        _check_url(key, value)
    return links


def _check_url(key, value):
    if value and not value.startswith(("https://", "mailto:")):
        raise BuildError(f'data/links.json: "{key}" must start with https:// or mailto:, got "{value}"')


def _resolve(links, key):
    if key not in links:
        raise BuildError(f'the page asks for link "{key}", which data/links.json does not have')
    return links[key]


def _flag_holds(links, flags, extra):
    for flag in flags.split():
        negate = flag.startswith("!")
        name = flag.lstrip("!")
        value = extra[name] if name in extra else bool(_resolve(links, name))
        if value == negate:
            return False
    return True


def apply(page, links, extra=None):
    """extra: further flags a page can test with data-needs."""
    extra = extra or {}

    def fill(attrs):
        url = _resolve(links, get_attr(attrs, "data-link"))
        set_attr(attrs, "href", esc(url) if url else "#")

    def toggle(attrs):
        set_attr(attrs, "hidden", None if _flag_holds(links, get_attr(attrs, "data-needs"), extra) else True)

    page = rewrite_tags(page, "data-link", fill)
    page = rewrite_tags(page, "data-needs", toggle)
    return page
