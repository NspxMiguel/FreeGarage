"""Extra API routes, kept out of server.py so each page's server side lives in its own module.

A route is (compiled regex, handler). A handler is called as handler(app, match, body, query) where body is the parsed JSON
(POST) or None (GET) and query is parse_qs of the URL's query string, and returns a JSON-able object. It raises server.ApiError for a refusal. Nothing here may open a
network connection (tests/test_core_has_no_network.py checks the whole package).
"""
import re

GET = []     # [(regex, handler)]
POST = []


def get(pattern):
    def deco(fn):
        GET.append((re.compile(pattern + r'\Z'), fn))
        return fn
    return deco


def post(pattern):
    def deco(fn):
        POST.append((re.compile(pattern + r'\Z'), fn))
        return fn
    return deco


def load():
    """Import the modules that register routes (each does its own @get/@post)."""
    from . import api_progress, api_share, api_wardrobe, api_gear   # noqa: F401
