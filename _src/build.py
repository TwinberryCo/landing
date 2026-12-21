"""Edit _src/*.html, then run python3 _src/build.py to regenerate all public pages."""
from html import escape
import json
from pathlib import Path
import re

SRC = Path(__file__).resolve().parent
ROOT = SRC.parent
SITE = 'https://' + (ROOT / 'CNAME').read_text().strip() + '/'
PATHS = {'it': '', 'en': 'en/', 'de': 'de/'}
HOME = 'index.html'
POLICY = 'cookie-policy.html'
IMAGE = SITE + 'images/occhiali-hd.webp'
META = {
    HOME: {
        'it': ('Occhiali su misura con scansione e stampa 3D | Twinberry',
               'Scopri Twinberry Classic, la montatura modulare creata dalla scansione 3D del tuo viso. Scegli forma e colore e chiedi un preventivo per i tuoi occhiali.'),
        'en': ('Made-to-measure glasses with 3D scanning and printing | Twinberry',
               'Discover Twinberry Classic, a modular frame made from a 3D scan of your face. Choose your shape and colour and request a quote for your custom glasses.'),
        'de': ('Brillen nach Maß mit 3D-Scan und 3D-Druck | Twinberry',
               'Entdecke Twinberry Classic, die modulare Brillenfassung nach Maß. Wir scannen dein Gesicht in 3D. Wähle Form und Farbe und fordere ein Angebot an.'),
    },
    POLICY: {
        'it': ('Informativa sui cookie | Twinberry', 'Scopri quali cookie utilizza Twinberry e come gestire le tue preferenze di consenso.'),
        'en': ('Cookie policy | Twinberry', 'Learn which cookies Twinberry uses and how to manage your consent preferences.'),
        'de': ('Cookie-Richtlinie | Twinberry', 'Erfahre, welche Cookies Twinberry verwendet und wie du deine Einwilligung verwalten kannst.'),
    },
}


def schema(url, lang, title, description):
    org = {'@id': SITE + '#organization'}
    website = {'@id': SITE + '#website'}
    graph = [
        {**org, '@type': 'Organization', 'name': 'Twinberry', 'url': SITE,
         'logo': SITE + 'android-chrome-512x512.png', 'email': 'info@twinberry.it',
         'telephone': '+393383830276', 'sameAs': ['https://www.instagram.com/twinberry__',
                                                  'https://www.linkedin.com/company/wearetwinberry/']},
        {**website, '@type': 'WebSite', 'name': 'Twinberry', 'url': SITE,
         'publisher': org, 'inLanguage': list(PATHS)},
        {'@type': 'WebPage', '@id': url + '#webpage', 'url': url, 'name': title,
         'description': description, 'inLanguage': lang, 'isPartOf': website,
         'about': org, 'image': IMAGE},
    ]
    return json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False, indent=2)


def head(page, lang, urls):
    title, description = META[page][lang]
    url = urls[lang]
    tags = [
        '<title>' + escape(title) + '</title>',
        f'<meta name="description" content="{escape(description)}">',
        f'<link rel="canonical" href="{url}">',
    ]
    for code, href in {**urls, 'x-default': urls['it']}.items():
        tags.append(f'<link rel="alternate" hreflang="{code}" href="{href}">')
    props = {'type': 'website', 'site_name': 'Twinberry', 'url': url,
             'locale': {'it': 'it_IT', 'en': 'en_GB', 'de': 'de_DE'}[lang],
             'title': title, 'description': description, 'image': IMAGE,
             'image:width': '1536', 'image:height': '1024',
             'image:alt': {'it': 'Dettaglio della montatura Twinberry Classic',
                           'en': 'Twinberry Classic frame detail',
                           'de': 'Detail der Twinberry Classic'}[lang]}
    tags.extend(f'<meta property="og:{key}" content="{escape(value)}">' for key, value in props.items())
    tags.append('<meta name="twitter:card" content="summary_large_image">')
    if page == HOME:
        tags.append('<script type="application/ld+json">\n' + schema(url, lang, title, description) + '\n  </script>')
    return '\n  '.join(tags)


def localize(source, page, lang, urls):
    # Translation groups use simple, non-nested language wrappers in both templates.
    def select(m):
        return m[0] if m[2] == lang else ''

    html = re.sub(r'<(span|p|div) lang="(it|en|de)">.*?</\1>', select, source, flags=re.S)
    html = html.replace('<html lang="it">', f'<html lang="{lang}">')
    for key, attr in [('label', 'aria-label'), ('alt', 'alt'), ('placeholder', 'placeholder')]:
        pattern = rf'{attr}="([^"]*)" data-en-{key}="([^"]*)" data-de-{key}="([^"]*)"'
        html = re.sub(pattern, lambda m: f'{attr}="{dict(zip(PATHS, m.groups()))[lang]}"', html)
    prefix = '../' if PATHS[lang] else ''
    html = re.sub(r'(src|href)="(?=images/|css/|js/|android-chrome-192x192.png|apple-touch-icon.png|site.webmanifest)',
                  rf'\1="{prefix}', html)
    for code, path in PATHS.items():
        dest = prefix + path + ('' if page == HOME else POLICY)
        html = html.replace('{{lang}}' + code, dest or './')
    html = html.replace(f'hreflang="{lang}"', f'hreflang="{lang}" aria-current="page"')
    html = html.replace('{{head}}', head(page, lang, urls))
    assert '{{' not in html and 'data-en-' not in html and 'data-de-' not in html
    return re.sub(r'(?m)^[ \t]+\n', '', html)


def build():
    sitemap = ['<?xml version="1.0" encoding="UTF-8"?>',
               '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for page in META:
        source = (SRC / page).read_text(encoding='utf-8')
        urls = {lang: SITE + path + ('' if page == HOME else page) for lang, path in PATHS.items()}
        for lang, path in PATHS.items():
            dest = ROOT / path / page
            dest.parent.mkdir(exist_ok=True)
            dest.write_text(localize(source, page, lang, urls), encoding='utf-8')
            sitemap.append(f'  <url><loc>{urls[lang]}</loc></url>')
    (ROOT / 'sitemap.xml').write_text('\n'.join(sitemap + ['</urlset>', '']), encoding='utf-8')


if __name__ == '__main__':
    build()
