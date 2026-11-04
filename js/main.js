(() => {
  const lightbox = document.querySelector('[data-lightbox]');
  const lightboxImage = document.querySelector('[data-lightbox-image]');
  const lightboxCaption = document.querySelector('[data-lightbox-caption]');
  const closeLightbox = document.querySelector('[data-lightbox-close]');
  const status = document.querySelector('[data-status]');
  let triggerElement;

  // Запам'ятовуємо, чим відкрили фото: мишею/тапом чи клавіатурою.
  // Після Esc фокус повертається на кнопку фото (так треба для доступності),
  // але для миші/тапу рамку й збільшення не показуємо.
  let openedByPointer = false;
  document.querySelectorAll('[data-lightbox-src]').forEach((button) => {
    button.addEventListener('pointerdown', () => { openedByPointer = true; });
    button.addEventListener('keydown', () => { openedByPointer = false; });
    button.addEventListener('click', () => {
      triggerElement = button;
      lightboxImage.src = button.dataset.lightboxSrc;
      lightboxImage.alt = button.dataset.lightboxAlt;
      lightboxCaption.textContent = button.dataset.lightboxAlt;
      lightbox.showModal();
      closeLightbox.focus();
    });
  });

  const restoreFocus = () => {
    if (!triggerElement) return;
    if (openedByPointer) {
      triggerElement.classList.add('is-pointer-focus');
      triggerElement.addEventListener('blur', () => triggerElement.classList.remove('is-pointer-focus'), { once: true });
    }
    triggerElement.focus({ preventScroll: true });
  };
  const close = () => lightbox.close();
  closeLightbox.addEventListener('click', close);
  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) close();
  });
  lightbox.addEventListener('close', () => {
    lightboxImage.src = '';
    restoreFocus();
  });

  const setStatus = (message) => {
    status.textContent = message;
    window.setTimeout(() => { status.textContent = ''; }, 3500);
  };
  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setStatus('Посилання скопійовано.');
    } catch {
      setStatus('Не вдалося скопіювати посилання.');
    }
  };
  document.querySelector('[data-copy-url]').addEventListener('click', copyUrl);
  document.querySelector('[data-share]').addEventListener('click', async () => {
    if (navigator.share) {
      try { await navigator.share({ title: document.title, url: window.location.href }); } catch (error) { if (error.name !== 'AbortError') setStatus('Не вдалося відкрити меню поширення.'); }
    } else {
      await copyUrl();
    }
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); } });
  }, { threshold: 0.15 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
})();

/* ---------- Нові блоки: «Його слова», «Запаліть свічку», «Місце поховання» ---------- */
(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. «Його слова» — автоперемикання фраз
  const box = document.querySelector('[data-words]');
  if (box) {
    const items = [...box.querySelectorAll('.words__item')];
    let current = 0;

    const show = (n) => {
      current = (n + items.length) % items.length;
      items.forEach((el, k) => {
        el.classList.toggle('on', k === current);
        el.querySelector('button').setAttribute('aria-pressed', k === current);
      });
    };

    items.forEach((el, k) => {
      el.querySelector('button').addEventListener('click', () => {
        box.classList.add('paused');
        show(k);
      });
    });
    box.addEventListener('animationend', (e) => {
      if (e.animationName === 'words-fill' && !reducedMotion) show(current + 1);
    });
    box.addEventListener('mouseenter', () => box.classList.add('paused'));
    box.addEventListener('mouseleave', () => box.classList.remove('paused'));
    box.addEventListener('focusout', (e) => {
      if (!box.contains(e.relatedTarget)) box.classList.remove('paused');
    });
    new IntersectionObserver(([entry]) => {
      box.classList.toggle('offscreen', !entry.isIntersecting);
    }).observe(box);
    show(0);
  }

  // 2. «Запаліть свічку» — лічильник через API (worker/), з локальним запасним варіантом
  const candle = document.querySelector('[data-candle]');
  if (candle) {
    const lightBtn = candle.querySelector('[data-light]');
    const count = candle.querySelector('[data-count]');
    const label = candle.querySelector('.counter-label');
    const done = candle.querySelector('[data-done]');
    const fmt = new Intl.NumberFormat('uk-UA');
    const plural = new Intl.PluralRules('uk');
    const forms = { one: 'людина запалила', few: 'людини запалили', many: 'людей запалили', other: 'людини запалили' };
    const slug = candle.dataset.slug || 'default';
    const endpoint = (candle.dataset.candleEndpoint || '').replace(/\/$/, '');
    const apiUrl = endpoint ? `${endpoint}/candles/${slug}` : '';
    const storageKey = `candle-lit:${slug}`;
    const today = new Date().toDateString();
    let n = 0;

    const render = () => {
      count.textContent = fmt.format(n);
      label.textContent = `${forms[plural.select(n)]} свічку пам’яті`;
    };
    const setLit = () => {
      candle.classList.add('lit');
      lightBtn.disabled = true;
      lightBtn.textContent = 'Свічку запалено';
    };
    const remember = () => { try { localStorage.setItem(storageKey, today); } catch {} };

    let litToday = false;
    try { litToday = localStorage.getItem(storageKey) === today; } catch {}
    if (litToday) setLit();

    // Початкове значення: з API, інакше з localStorage (щоб не показувати «0» без мережі)
    try { n = Number(localStorage.getItem(`${storageKey}:count`)) || 0; } catch {}
    render();
    if (apiUrl) {
      fetch(apiUrl, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((data) => { n = data.count; render(); })
        .catch(() => {});
    }

    lightBtn.addEventListener('click', async () => {
      lightBtn.disabled = true;
      try {
        if (!apiUrl) throw new Error('no endpoint');
        const r = await fetch(apiUrl, { method: 'POST' });
        if (!r.ok) throw new Error(String(r.status));
        n = (await r.json()).count;
      } catch {
        n++; // мережі немає або API ще не налаштований: рахуємо локально
      }
      render();
      setLit();
      remember();
      try { localStorage.setItem(`${storageKey}:count`, String(n)); } catch {}
      done.textContent = 'Дякуємо, що пам’ятаєте';
    });
  }

  // 3. «Місце поховання» — копіювання адреси
  const copyAddr = document.querySelector('[data-copy-addr]');
  if (copyAddr) {
    const addrStatus = document.querySelector('[data-addr-status]');
    copyAddr.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText('м. Київ, вул. Лісове кладовище, 1 — Сектор 12, ряд 3, місце 7');
        addrStatus.textContent = 'Адресу скопійовано';
      } catch {
        addrStatus.textContent = 'Не вдалося скопіювати. Виділіть адресу вручну.';
      }
    });
  }
})();
