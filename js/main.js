(() => {
  const root = document.documentElement;
  const menu = document.querySelector('#navigation');
  const toggle = document.querySelector('.toggle');
  const detail = document.querySelector('#detail');

  const picker = document.querySelector('.model-picker');
  const choices = [...picker.querySelectorAll('button')];
  let viewIndex = 0;
  let color = 'black';

  const labels = {
    it: ['Foto', 'Trascina o usa le frecce per ruotare', 'Ingrandisci', 'Riduci', 'Ripristina vista', '3D non disponibile. Puoi usare le foto.'],
    en: ['Photos', 'Drag or use arrow keys to rotate', 'Zoom in', 'Zoom out', 'Reset view', '3D unavailable. You can still browse photos.'],
    de: ['Fotos', 'Zum Drehen ziehen oder Pfeiltasten nutzen', 'Vergrößern', 'Verkleinern', 'Ansicht zurücksetzen', '3D nicht verfügbar. Die Fotos bleiben verfügbar.']
  }[root.lang];
  const foldLabels = {
    it: ['Chiudi le aste', 'Apri le aste'],
    en: ['Fold temples', 'Open temples'],
    de: ['Bügel einklappen', 'Bügel ausklappen']
  }[root.lang];
  const scriptURL = new URL(document.currentScript.src);
  const viewerURL = new URL('frames.min.js', scriptURL);
  viewerURL.search = scriptURL.search;
  const panel = document.createElement('div');
  panel.className = 'viewer';
  panel.innerHTML = `
    <canvas tabindex="0"></canvas>
    <div class="viewer-controls">
      <button type="button" data-action="photo">${labels[0]}</button>
      <button type="button" data-action="out" aria-label="${labels[3]}">−</button>
      <button type="button" data-action="in" aria-label="${labels[2]}">+</button>
      <button type="button" data-action="reset" aria-label="${labels[4]}">↺</button>
    </div>
    <button class="fold-temples" type="button" data-action="fold">${foldLabels[0]}</button>
    <span>${labels[1]}</span>`;
  const canvas = panel.querySelector('canvas');
  const foldButton = panel.querySelector('.fold-temples');
  let viewer, loading, active, is3D = false, closed = false;

  function fold(value) {
    closed = value;
    viewer.setClosed(closed);
    foldButton.textContent = foldLabels[Number(closed)];
  }

  function loadViewer() {
    if (!loading) loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = viewerURL;
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
    return loading;
  }

  function displayStage() {
    const stage = active.querySelector('.stage');
    const toggle = stage.querySelector('button.view-3d');
    toggle.hidden = is3D;
    if (is3D) {
      stage.append(panel);
      canvas.setAttribute('aria-label', [active.querySelector('h3').textContent,
        active.querySelector('.frame-colors strong').textContent, labels[1]].join(' · '));
      viewer.show(active.id.slice(-1).toUpperCase(), color);
    } else panel.remove();
    active.querySelectorAll('.views button').forEach((view, index) => {
      view.setAttribute('aria-pressed', String(!is3D && index === viewIndex));
    });
  }

  function unavailable() {
    is3D = false;
    displayStage();
    const status = document.createElement('span');
    status.className = 'viewer-error';
    status.setAttribute('role','status');
    status.textContent = labels[5];
    active.querySelector('.stage').append(status);
    document.querySelectorAll('.view-3d').forEach(button => button.disabled = true);
  }
  canvas.addEventListener('webglcontextlost', unavailable);
  panel.addEventListener('click', event => {
    switch (event.target.dataset.action) {
      case 'photo':
        is3D = false;
        displayStage();
        active.querySelector('.view-3d').focus({preventScroll:true});
        break;
      case 'fold': fold(!closed); break;
      case 'reset': fold(false); viewer.reset(); break;
      case 'in': viewer.changeZoom(1.2); break;
      case 'out': viewer.changeZoom(1/1.2); break;
    }
  });

  function updateColor(model) {
    const swatch = model.querySelector(`.swatches input[value="${color}"]`);
    swatch.checked = true;
    const name = swatch.getAttribute('aria-label');
    model.querySelector('.frame-colors strong').textContent = name;

    const suffix = color === 'black' ? '' : '-' + color;
    const preview = model.querySelector('.stage img');
    model.querySelectorAll('.views img').forEach((thumb, index) => {
      const full = thumb.dataset.full.replace('.webp', suffix + '.webp');
      const small = full.replace('models/', 'models/thumbs/');
      if (thumb.getAttribute('src') !== small) thumb.src = small;
      if (index === viewIndex) {
        if (preview.getAttribute('src') !== full) preview.src = full;
        preview.alt = thumb.alt + ' · ' + name;
      }
    });
    const contact = model.querySelector('.pill');
    const subject = model.querySelector('h3').textContent + ' · ' + name;
    contact.search = '?subject=' + encodeURIComponent(subject);
  }

  function showModel(choice) {
    choices.forEach(button => {
      const selected = choice === button;
      button.setAttribute('aria-pressed', String(selected));
      const model = document.getElementById(button.getAttribute('aria-controls'));
      model.hidden = !selected;
      if (!selected) return;

      active = model;
      updateColor(model);
    });
    displayStage();
  }

  choices.forEach(choice => {
    choice.addEventListener('click', () => showModel(choice));
    const model = document.getElementById(choice.getAttribute('aria-controls'));
    const colors = model.querySelector('.frame-colors');
    colors.hidden = false;
    colors.addEventListener('change', event => {
      color = event.target.value;
      updateColor(model);
      displayStage();
    });
    const toggle = model.querySelector('.view-3d');
    toggle.hidden = false;
    toggle.addEventListener('click', async () => {
      toggle.setAttribute('aria-busy','true');
      try {
        await loadViewer();
        if (active !== model) return;
        viewer ??= window.Twinberry3D.create(canvas);
        is3D = true;
        displayStage();
        canvas.focus({preventScroll:true});
      } catch {
        unavailable();
      } finally {
        toggle.removeAttribute('aria-busy');
      }
    });
    model.querySelectorAll('.views button').forEach((view, index) => {
      view.addEventListener('click', () => {
        is3D = false;
        viewIndex = index;
        showModel(choice);
      });
    });
  });
  showModel(choices.find(choice => '#' + choice.getAttribute('aria-controls') === location.hash) || choices[0]);
  picker.hidden = false;

  const loader = document.querySelector('.preloader');
  if (loader && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    const photo = document.querySelector('.product img');
    const dismiss = () => {
      loader.classList.add('ready');
      setTimeout(() => loader.remove(), 350);
    };
    setTimeout(() => {
      if (photo.complete) dismiss();
      else {
        photo.addEventListener('load', dismiss, { once: true });
        photo.addEventListener('error', dismiss, { once: true });
      }
    }, 600);
    setTimeout(() => loader.remove(), 2350);
  }

  // Keep the support button visible next to the logo on narrow screens.
  const languages = document.querySelector('.languages');
  const tools = languages.parentElement;
  const compact = matchMedia('(max-width: 540px)');
  function placeLanguages() {
    if (compact.matches) menu.append(languages);
    else tools.prepend(languages);
  }
  placeLanguages();
  compact.addEventListener('change', placeLanguages);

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
