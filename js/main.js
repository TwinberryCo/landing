(() => {
  const root = document.documentElement;
  const menu = document.querySelector('#navigation');
  const toggle = document.querySelector('.toggle');
  const detail = document.querySelector('#detail');

  function setMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('open', open);
  }

  toggle.addEventListener('click', () => {
    const open = !menu.classList.contains('open');
    setMenu(open);
    if (open) menu.querySelector('a').focus({ preventScroll: true });
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('open')) {
      setMenu(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!toggle.contains(event.target)) setMenu(false);
  });
  document.addEventListener('focusin', event => {
    if (!event.target.closest('.masthead')) setMenu(false);
  });

  document.querySelector('.hotspot').addEventListener('click', () => detail.showModal());
  detail.addEventListener('click', event => {
    if (event.target === detail || event.target.closest('a')) detail.close();
  });

  const assembly = document.querySelector('.assembly');
  const assemblyButton = assembly.querySelector('button');
  assemblyButton.addEventListener('click', () => {
    const separated = assembly.classList.toggle('separated');
    assemblyButton.setAttribute('aria-expanded', String(separated));
  });

  const languageLinks = document.querySelectorAll('.languages a');
  const newsletter = document.querySelector('#mc-form');
  const email = newsletter.elements.EMAIL;
  const submit = newsletter.querySelector('button');
  const status = document.querySelector('#mc-status');
  const messages = {
    pending: {
      it: 'Invio in corso…',
      en: 'Submitting…',
      de: 'Wird gesendet…',
    },
    success: {
      it: 'Richiesta ricevuta. Controlla la tua posta per eventuali istruzioni di conferma.',
      en: 'Request received. Check your inbox for any confirmation instructions.',
      de: 'Anfrage erhalten. Schau in deinem Posteingang nach, ob du deine Anmeldung bestätigen musst.',
    },
    existing: {
      it: 'Questo indirizzo è già iscritto.',
      en: 'This email is already subscribed.',
      de: 'Diese E-Mail-Adresse ist bereits angemeldet.',
    },
    invalid: {
      it: 'Inserisci un indirizzo email valido.',
      en: 'Enter a valid email address.',
      de: 'Gib eine gültige E-Mail-Adresse ein.',
    },
    error: {
      it: 'Non è stato possibile verificare l’iscrizione. Riprova più tardi o scrivici a info@twinberry.it.',
      en: 'We could not verify your subscription. Try again later or email info@twinberry.it.',
      de: 'Wir konnten deine Anmeldung nicht überprüfen. Versuche es später erneut oder schreib uns an info@twinberry.it.',
    },
  };
  function showStatus(state) {
    status.dataset.state = state;
    status.textContent = messages[state]?.[root.lang] || '';
  }
  email.addEventListener('invalid', () => showStatus('invalid'));
  email.addEventListener('input', () => showStatus(''));

  // Mailchimp's embedded form uses JSONP across origins on static sites.
  // Keep the native POST as a fallback when JavaScript is unavailable.
  let requestId = 0;
  newsletter.addEventListener('submit', event => {
    event.preventDefault();
    if (submit.disabled || newsletter.querySelector('.trap input').value) return;
    const url = new URL(newsletter.action);
    url.pathname = '/subscribe/post-json';
    const callback = 'twinberrySubscribe' + (++requestId);
    for (const [name, value] of new FormData(newsletter)) url.searchParams.set(name, value);
    url.searchParams.set('c', callback);
    const script = document.createElement('script');
    script.src = url.href;
    script.referrerPolicy = 'no-referrer';
    submit.disabled = true;
    email.readOnly = true;
    showStatus('pending');
    const timeout = setTimeout(() => finish('error'), 12000);
    function finish(state) {
      clearTimeout(timeout);
      delete window[callback];
      script.remove();
      submit.disabled = false;
      email.readOnly = false;
      if (state === 'success') newsletter.reset();
      showStatus(state);
    }
    window[callback] = data => {
      if (/already subscribed|già iscritt/i.test(data?.msg)) finish('existing');
      else if (data?.result === 'success') finish('success');
      else if (/invalid email|valid email|email non valid/i.test(data?.msg)) finish('invalid');
      else finish('error');
    };
    script.onerror = () => finish('error');
    document.head.append(script);
    newsletter.dispatchEvent(new Event('newsletter_submit', { bubbles: true }));
  });
  const attrs = [
    ['[data-en-alt]', 'alt', 'enAlt'],
    ['[data-en-label]', 'aria-label', 'enLabel'],
    ['[data-en-placeholder]', 'placeholder', 'enPlaceholder'],
  ];
  const translations = [];
  for (const [selector, attribute, key] of attrs) {
    for (const node of document.querySelectorAll(selector)) {
      translations.push({node, attribute, it: node.getAttribute(attribute), en: node.dataset[key], de: node.dataset[key.replace(/^en/, 'de')]});
    }
  }
  const description = document.querySelector('meta[name="description"]');
  const titles = {
    it: document.title,
    en: 'Twinberry — Made-to-measure glasses',
    de: 'Twinberry — Brillen nach Maß',
  };
  const descriptions = {
    de: 'Entdecke Brillen nach Maß von Twinberry. Aus einem 3D-Scan deines Gesichts entsteht eine modulare Fassung in deiner Wunschform und -farbe.',
    it: description.content,
    en: 'Explore Twinberry eyewear. A 3D scan of your face becomes a made-to-measure, customisable, modular frame.',
  };

  function setLanguage(lang) {
    root.lang = lang;
    showStatus(status.dataset.state || '');
    document.title = titles[lang];
    description.content = descriptions[lang];
    for (const item of translations) item.node.setAttribute(item.attribute, item[lang]);
    for (const link of languageLinks) {
      if (link.hreflang === lang) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    document.querySelector('#policy').search = '?lang=' + lang;
    try { localStorage.setItem('twinberry-lang', lang); } catch { /* URL still works without storage. */ }
  }

  setLanguage(root.lang);
  for (const link of languageLinks) {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const url = new URL(location.href);
      url.searchParams.set('lang', link.hreflang);
      history.replaceState(null, '', url);
      setLanguage(link.hreflang);
    });
  }

  // Keep links to the previous landing page sections usable.
  const redirects = { about: 'metodo', services: 'metodo', portfolio: 'classic', who_we_are: 'team', contact: 'contatti' };
  function followOldLink() {
    const id = redirects[location.hash.slice(1)];
    if (typeof id === 'string') document.getElementById(id).scrollIntoView();
  }
  window.addEventListener('hashchange', followOldLink);
  followOldLink();

  if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        entry.target.classList.add('reveal');
      }
    });
    document.querySelectorAll(
      '.hero-copy, .section-head, .steps article, .classic > *, .people article, ' +
      '.faq h2, .questions details, .contact, #newsletter, .footer-main'
    ).forEach(element => observer.observe(element));
  }
})();
