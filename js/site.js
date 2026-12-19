// Set the language before the first paint, including on the cookie policy page.
(() => {
  const root = document.documentElement;
  const languages = ['it', 'en', 'de'];
  let lang = new URLSearchParams(location.search).get('lang');
  try {
    if (languages.includes(lang)) localStorage.setItem('twinberry-lang', lang);
    else lang = localStorage.getItem('twinberry-lang');
  } catch { /* The URL works even when local storage is unavailable. */ }
  root.lang = languages.includes(lang) ? lang : 'it';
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
