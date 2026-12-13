/* ========================================
   Aditya Ghai Portfolio JS
   ======================================== */

(function () {
  'use strict';

  // --- Nav scroll effect & accurate scroll-spy ---
  const nav = document.getElementById('nav');
  const toggle = document.getElementById('navToggle');
  const links = document.getElementById('navLinks');
  const backdrop = document.getElementById('navBackdrop');

  const navLinkMap = new Map();
  links.querySelectorAll('a[href^="#"]').forEach(a => {
    navLinkMap.set(a.getAttribute('href').slice(1), a);
  });

  const trackedSections = Array.from(document.querySelectorAll('section[id]'))
    .filter(s => navLinkMap.has(s.id));

  let activeId = '';
  const setActiveNav = (id) => {
    if (id === activeId) return;
    activeId = id;
    navLinkMap.forEach((link, sectionId) => {
      link.classList.toggle('active', sectionId === id);
    });
  };

  let scrollTicking = false;
  const updateOnScroll = () => {
    scrollTicking = false;
    nav.classList.toggle('scrolled', window.scrollY > 40);

    // Highlight Contact when scrolled to the bottom of the page
    const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 60;
    if (nearBottom && trackedSections.length) {
      setActiveNav(trackedSections[trackedSections.length - 1].id);
      return;
    }

    const offset = window.scrollY + Math.min(window.innerHeight * 0.35, 280);
    let current = '';
    for (const section of trackedSections) {
      if (section.offsetTop <= offset) {
        current = section.id;
      }
    }
    setActiveNav(current);
  };

  window.addEventListener('scroll', () => {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(updateOnScroll);
    }
  }, { passive: true });

  window.addEventListener('resize', () => {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(updateOnScroll);
    }
  }, { passive: true });

  updateOnScroll();

  // --- Mobile menu ---
  const closeMenu = () => {
    toggle.classList.remove('active');
    links.classList.remove('open');
    if (backdrop) backdrop.classList.remove('open');
    document.body.classList.remove('nav-open');
    toggle.setAttribute('aria-expanded', 'false');
  };

  toggle.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    toggle.classList.toggle('active', open);
    if (backdrop) backdrop.classList.toggle('open', open);
    document.body.classList.toggle('nav-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  });

  if (backdrop) {
    backdrop.addEventListener('click', closeMenu);
  }

  links.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', closeMenu);
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeMenu();
  });

  // --- Copy email button ---
  const copyBtn = document.getElementById('copyEmail');
  if (copyBtn) {
    let copyTimer = null;
    copyBtn.addEventListener('click', () => {
      const email = copyBtn.dataset.email;
      const done = () => {
        copyBtn.textContent = 'Copied!';
        clearTimeout(copyTimer);
        copyTimer = setTimeout(() => {
          copyBtn.textContent = 'Copy Email';
        }, 2000);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(done).catch(() => {
          window.location.href = `mailto:${email}`;
        });
      } else {
        window.location.href = `mailto:${email}`;
      }
    });
  }

  // --- Scroll reveal ---
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
  );

  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

  // --- Defer project videos until they are close to the viewport ---
  const lazyVideos = document.querySelectorAll('video[data-src]');

  if (lazyVideos.length) {
    const videoObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          const video = entry.target;
          videoObserver.unobserve(video);
          video.src = video.dataset.src;
          video.removeAttribute('data-src');
          video.load();
          const play = video.play();
          if (play) play.catch(() => { video.controls = true; });
        });
      },
      { rootMargin: '300px 0px' }
    );

    lazyVideos.forEach(v => videoObserver.observe(v));
  }

  // --- Fetch Medium articles ---
  const blogGrid = document.getElementById('blogGrid');
  const MEDIUM_USER = 'adityaghailbdrp1';
  const MEDIUM_URL = `https://medium.com/@${MEDIUM_USER}`;
  const RSS_URL = `https://api.rss2json.com/v1/api.json?rss_url=https://medium.com/feed/@${MEDIUM_USER}`;

  const escapeHtml = (str) =>
    String(str).replace(/[&<>"']/g, c => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));

  // Safari/iOS fails on "YYYY-MM-DD HH:MM:SS" without ISO 'T'
  const formatPubDate = (raw) => {
    if (!raw) return '';
    const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T') + 'Z';
    const d = new Date(normalized);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  // Extract first real image from description, skipping Medium 1x1 stat pixels
  const extractThumb = (article) => {
    if (article.thumbnail && !article.thumbnail.includes('medium.com/_/stat')) {
      return article.thumbnail;
    }
    const regex = /<img[^>]+src="([^">]+)"/g;
    let match;
    while ((match = regex.exec(article.description || '')) !== null) {
      if (!match[1].includes('medium.com/_/stat')) return match[1];
    }
    return '';
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  fetch(RSS_URL, { signal: controller.signal })
    .then(res => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then(data => {
      clearTimeout(timeoutId);
      if (data.status !== 'ok' || !data.items || data.items.length === 0) {
        blogGrid.innerHTML = `<p class="blog__loading mono">No articles found. <a href="${MEDIUM_URL}" target="_blank" rel="noopener noreferrer" class="link-underline">Visit Medium &rarr;</a></p>`;
        return;
      }

      // Keep the 3-column grid symmetrical (3 or 6 cards)
      const count = data.items.length >= 6 ? 6 : Math.min(3, data.items.length);
      const articles = data.items.slice(0, count);

      blogGrid.innerHTML = articles.map(article => {
        const date = formatPubDate(article.pubDate);
        const thumb = extractThumb(article);

        // Strip HTML for the excerpt (parsed inertly so Medium's tracking
        // pixels in the feed HTML are never requested)
        const doc = new DOMParser().parseFromString(article.description || '', 'text/html');
        const text = doc.body.textContent
          .replace(/https?:\/\/\S+/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        const desc = text.length > 150 ? text.slice(0, 150).trimEnd() + '…' : text;

        return `
          <a href="${escapeHtml(article.link)}" target="_blank" rel="noopener noreferrer" class="blog-card reveal">
            ${thumb ? `<div class="blog-card__media"><img class="blog-card__thumb" src="${escapeHtml(thumb)}" alt="" loading="lazy" decoding="async" /></div>` : ''}
            <div class="blog-card__body">
              ${date ? `<span class="blog-card__date mono">${escapeHtml(date)}</span>` : ''}
              <h3>${escapeHtml(article.title)}</h3>
              <p>${escapeHtml(desc)}</p>
            </div>
          </a>
        `;
      }).join('');

      blogGrid.querySelectorAll('.reveal').forEach(el => observer.observe(el));
    })
    .catch(() => {
      clearTimeout(timeoutId);
      blogGrid.innerHTML =
        `<p class="blog__loading mono">Could not load articles. <a href="${MEDIUM_URL}" target="_blank" rel="noopener noreferrer" class="link-underline">Visit Medium &rarr;</a></p>`;
    });

})();
