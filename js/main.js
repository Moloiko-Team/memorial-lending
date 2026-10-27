(() => {
  const lightbox = document.querySelector('[data-lightbox]');
  const lightboxImage = document.querySelector('[data-lightbox-image]');
  const lightboxCaption = document.querySelector('[data-lightbox-caption]');
  const closeLightbox = document.querySelector('[data-lightbox-close]');
  const status = document.querySelector('[data-status]');
  let triggerElement;

  document.querySelectorAll('[data-lightbox-src]').forEach((button) => {
    button.addEventListener('click', () => {
      triggerElement = button;
      lightboxImage.src = button.dataset.lightboxSrc;
      lightboxImage.alt = button.dataset.lightboxAlt;
      lightboxCaption.textContent = button.dataset.lightboxAlt;
      lightbox.showModal();
      closeLightbox.focus();
    });
  });

  const close = () => {
    lightbox.close();
    triggerElement?.focus();
  };
  closeLightbox.addEventListener('click', close);
  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) close();
  });
  lightbox.addEventListener('close', () => {
    lightboxImage.src = '';
    triggerElement?.focus();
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
