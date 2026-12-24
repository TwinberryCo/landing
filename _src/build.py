"""Edit _src/*.html, then run python3 _src/build.py to regenerate all public pages."""
from html import escape
from hashlib import sha256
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
               'Scopri Twinberry Model O, la montatura modulare creata dalla scansione 3D del tuo viso. Scegli forma e colore e chiedi un preventivo per i tuoi occhiali.'),
        'en': ('Made-to-measure glasses with 3D scanning and printing | Twinberry',
               'Discover Twinberry Model O, a modular frame made from a 3D scan of your face. Choose your shape and colour and request a quote for your custom glasses.'),
        'de': ('Brillen nach Maß mit 3D-Scan und 3D-Druck | Twinberry',
               'Entdecke Twinberry Model O, die modulare Brillenfassung nach Maß. Wir scannen dein Gesicht in 3D. Wähle Form und Farbe und fordere ein Angebot an.'),
    },
    POLICY: {
        'it': ('Informativa sui cookie | Twinberry', 'Scopri quali cookie utilizza Twinberry e come gestire le tue preferenze di consenso.'),
        'en': ('Cookie policy | Twinberry', 'Learn which cookies Twinberry uses and how to manage your consent preferences.'),
        'de': ('Cookie-Richtlinie | Twinberry', 'Erfahre, welche Cookies Twinberry verwendet und wie du deine Einwilligung verwalten kannst.'),
    },
}


def model_gallery(lang):
    views = {
        'it': ['Vista frontale', 'Vista di tre quarti', 'Vista laterale', 'Logo sull’asta'],
        'en': ['Front view', 'Three-quarter view', 'Side view', 'Temple logo'],
        'de': ['Vorderansicht', 'Schrägansicht', 'Seitenansicht', 'Logo am Bügel'],
    }[lang]
    contact = {'it': 'Chiedi informazioni', 'en': 'Enquire by email', 'de': 'Anfrage senden'}[lang]
    descriptions = {
        'it': {
            'P': 'Un profilo sottile, con lenti ampie e arrotondate. Due piccoli inserti argentati segnano gli angoli del frontale.',
            'F': 'Il bordo superiore sale verso le tempie e si assottiglia sotto le lenti, disegnando una delicata forma a farfalla.',
            'M': 'Lenti rettangolari con angoli morbidi, un ponte alto e un bordo sottile che si incurva appena sopra le lenti.',
            'O': 'Due cerchi e un ponte sottile. Le aste dritte, a sezione rettangolare, portano il simbolo Twinberry vicino alla cerniera.',
            'T': 'Un cerchio e un quadrato dagli angoli morbidi. Il pittogramma Twinberry diventa la forma della montatura.',
        },
        'en': {
            'P': 'A fine rim surrounds generous rounded lenses. Small silver accents mark the outer corners.',
            'F': 'The upper rim sweeps up at the temples and tapers below the lenses for a subtle butterfly shape.',
            'M': 'Soft corners frame the rectangular lenses. A high bridge joins the two gently curved brows.',
            'O': 'Two circles joined by a slim bridge. Straight, flat-sided temples carry the Twinberry mark near the hinge.',
            'T': 'A circle and a soft-edged square turn the Twinberry symbol into a frame.',
        },
        'de': {
            'P': 'Ein feiner Rand umschließt die großen, rundlichen Gläser. Kleine silberne Einsätze betonen die äußeren Ecken.',
            'F': 'Der obere Rand steigt an den Schläfen an und wird unter den Gläsern schmaler. So entsteht eine sanfte Schmetterlingsform.',
            'M': 'Rechteckige Gläser mit abgerundeten Ecken, ein hoher Steg und ein leicht geschwungener oberer Rand.',
            'O': 'Zwei Kreise und ein schmaler Steg. Die geraden, flachen Bügel tragen das Twinberry-Zeichen am Scharnier.',
            'T': 'Ein Kreis und ein Quadrat mit abgerundeten Ecken machen das Twinberry-Zeichen zur Brillenfassung.',
        },
    }[lang]
    open_3d = {'it': 'Vista 3D', 'en': 'View in 3D', 'de': '3D-Ansicht'}[lang]
    colors = json.loads((SRC / 'colors.json').read_text(encoding='utf-8'))
    color_label = {'it': 'Colore', 'en': 'Colour', 'de': 'Farbe'}[lang]
    models = 'PFMOT'
    switches = ''.join(
        f'<button type="button" aria-controls="model-{m.lower()}" aria-pressed="{str(m == models[0]).lower()}">Model {m}</button>'
        for m in models
    )
    cards = [f'<div class="model-picker" hidden>{switches}</div>']
    for model in models:
        description = descriptions[model]
        name = f'Twinberry Model {model}'
        base = f'images/models/{model.lower()}'
        swatches = ''.join(
            f'<label title="{color[lang]}" style="--swatch:{color["hex"]}">'
            f'<input type="radio" name="color-{model}" value="{key}" aria-label="{color[lang]}"'
            f'{" checked" if key == "black" else ""}></label>'
            for key, color in colors.items()
        )
        thumbnails = ''.join(
            f'<button type="button" aria-pressed="{str(i == 1).lower()}">'
            f'<img src="images/models/thumbs/{model.lower()}-{i}.webp" data-full="{base}-{i}.webp" loading="lazy" width="320" height="320" alt="{name} · {views[i]}"></button>'
            for i in (1, 0, 2, 3)
        )
        cards.append(f'''<article class="model" id="model-{model.lower()}">
          <div class="stage">
            <img src="{base}-1.webp" loading="lazy" width="1800" height="1800" alt="{name} · {views[1]}">
            <button type="button" class="view-3d" hidden>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 2 22 7v10l-10 5-10-5V7zM2 7l10 5 10-5M12 12v10"/></svg>
              {open_3d}
            </button>
          </div>
          <div class="model-info">
            <h3>Twinberry <em>Model {model}</em></h3>
            <p>{description}</p>
            <div class="frame-colors" role="group" aria-label="{color_label}" hidden>
              <span><span class="color-label">{color_label} · </span><strong>{colors['black'][lang]}</strong></span>
              <div class="swatches">{swatches}</div>
            </div>
            <div class="views">{thumbnails}</div>
            <a class="pill" href="mailto:info@twinberry.it?subject=Twinberry%20Model%20{model}" aria-label="{contact} · {name}">{contact} <svg class="icon diagonal" aria-hidden="true"><use href="#arrow"/></svg></a>
          </div>
        </article>''')
    return '\n        '.join(cards)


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
             'image:alt': {'it': 'Dettaglio della montatura Twinberry Model O',
                           'en': 'Twinberry Model O frame detail',
                           'de': 'Detail der Twinberry Model O'}[lang]}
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
    if page == HOME:
        html = html.replace('{{models}}', model_gallery(lang))
        # Pages can serve fresh HTML while a browser still caches the previous
        # stylesheet or gallery script. Version each asset by its content.
        assets = {
            'css/styles.css': ['css/styles.css'],
            'js/main.js': ['js/main.js', 'js/frames.min.js'],
        }
        for asset, files in assets.items():
            fingerprint = sha256()
            for file in files:
                fingerprint.update((ROOT / file).read_bytes())
            version = fingerprint.hexdigest()[:16]
            html = html.replace(f'"{asset}"', f'"{asset}?v={version}"')
    prefix = '../' if PATHS[lang] else ''
    html = re.sub(r'(src|href|data-full)="(?=images/|css/|js/|android-chrome-192x192.png|apple-touch-icon.png|site.webmanifest)',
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
