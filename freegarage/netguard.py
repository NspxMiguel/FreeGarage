"""The one place that says which outside host this program may ever talk to.

Nothing in FreeGarage opens a connection to the internet unless allowed() says yes first. The answer is yes for exactly
one host (GarlicSaves) and only after the user pressed Agree in the first-run dialog. Everything else is refused."""
ALLOWED_HOSTS = frozenset({'garlicsaves.com'})


def allowed(host, consent):
    """True only for garlicsaves.com (or a subdomain of it), and only when the user chose GarlicSaves and agreed."""
    host = (host or '').strip().lower().rstrip('.')
    if not isinstance(consent, dict) or consent.get('mode') != 'garlic' or consent.get('agree') is not True:
        return False
    return any(host == h or host.endswith('.' + h) for h in ALLOWED_HOSTS)
