// Use the static page language. Preserve old ?lang= links and explicit preferences.
(() => {
  const root = document.documentElement;
  const links = [...document.querySelectorAll('link[rel="alternate"][hreflang]')];
  const current = new URL(location.href);
  const requested = current.searchParams.get('lang');
  const valid = value => ['it', 'en', 'de'].includes(value);
  let target = valid(requested) ? requested : root.lang;
  try {
    if (valid(requested)) localStorage.setItem('twinberry-lang', requested);
    else if (!document.referrer && current.pathname === '/' && !current.search && !current.hash) {
      const saved = localStorage.getItem('twinberry-lang');
      if (valid(saved)) target = saved;
    }
  } catch { /* The language links work without storage. */ }

  function localPage(lang) {
    const path = new URL(links.find(link => link.hreflang === lang).href).pathname;
    const base = new URL('../', document.currentScript.src);
    const url = new URL(path.slice(1), base);
    if (url.protocol === 'file:' && path.endsWith('/')) url.pathname += 'index.html';
    return url;
  }
  if (target !== root.lang || valid(requested)) {
    const url = localPage(target);
    current.searchParams.delete('lang');
    url.search = current.search;
    url.hash = current.hash;
    location.replace(url);
    return;
  }
  const pages = Object.fromEntries(['it', 'en', 'de'].map(lang => [lang, localPage(lang)]));
  document.addEventListener('DOMContentLoaded', () => {
    if (location.protocol === 'file:') {
      for (const link of document.querySelectorAll('a[href^="./"]')) {
        if (link.pathname.endsWith('/')) link.pathname += 'index.html';
      }
    }
    for (const link of document.querySelectorAll('a[hreflang]')) {
      const url = pages[link.hreflang];
      url.search = current.search;
      link.href = url.href;
      link.addEventListener('click', () => {
        link.hash = location.hash;
        try { localStorage.setItem('twinberry-lang', link.hreflang); } catch { /* Optional. */ }
      });
    }
  });
  root.classList.add('js');

  // Use the registered CookieYes domain and keep local visits out of GA4.
  if (!['twinberry.it', 'www.twinberry.it'].includes(location.hostname)) {
    root.classList.add('preview');
    return;
  }

  const measurementId = 'G-VT495ZP6BR';
  const disabled = 'ga-disable-' + measurementId;
  window[disabled] = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };

  let started = false;
  function setAnalytics(allowed) {
    if (allowed === !window[disabled]) return;
    window[disabled] = !allowed;
    window.gtag('consent', 'update', { analytics_storage: allowed ? 'granted' : 'denied' });
    if (!allowed || started) return;

    started = true;
    window.gtag('js', new Date());
    window.gtag('config', measurementId);
    const analytics = document.createElement('script');
    analytics.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
    document.head.append(analytics);
  }

  // Register before CookieYes loads so returning visitors' choices are respected.
  document.addEventListener('cookieyes_banner_load', ({ detail }) => {
    setAnalytics(detail?.isUserActionCompleted === true && detail.categories?.analytics === true);
  });
  document.addEventListener('cookieyes_consent_update', ({ detail }) => {
    setAnalytics(detail?.accepted?.includes('analytics') === true);
  });

  // Record intent only. Never pass the contact address or form values to GA.
  document.addEventListener('click', event => {
    if (window[disabled]) return;
    const link = event.target.closest('a[href^="mailto:"], a[href^="tel:"]');
    if (link) window.gtag('event', 'contact_click', {
      method: link.protocol === 'tel:' ? 'phone' : 'email',
      language: root.lang,
    });
  });
  document.addEventListener('newsletter_submit', () => {
    if (!window[disabled]) window.gtag('event', 'newsletter_submit', { language: root.lang });
  });

  const consent = document.createElement('script');
  consent.id = 'cookieyes';
  consent.src = 'https://cdn-cookieyes.com/client_data/fd3a4803320b7d1b58e87c25f4fd7a1f/script.js';
  document.head.append(consent);
})();
