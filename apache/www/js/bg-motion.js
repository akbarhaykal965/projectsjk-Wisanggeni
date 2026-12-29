/**
 * Animated Skena Background Layer — ThriftHub (Ringan, Smooth, GPU-accelerated)
 * Menampilkan ambient orb gradasi bergerak, marquee tipografi streetwear diagonal,
 * dan siluet hanger / QR hang-tag yang melayang pelan di belakang konten.
 */
(function (global) {
  'use strict';

  function mountAnimatedBg() {
    if (document.getElementById('thBgMotion')) return;

    const layer = document.createElement('div');
    layer.id = 'thBgMotion';
    layer.className = 'th-bg-motion no-print';
    layer.setAttribute('aria-hidden', 'true');

    const marqueeText = 'THRIFTHUB &bull; CURATED STREETWEAR &bull; VINTAGE FINDS &bull; ZERO FAST-FASHION &bull; WISANGGENI &bull; ';

    layer.innerHTML = `
      <div class="th-bg-orb orb-olive"></div>
      <div class="th-bg-orb orb-rust"></div>
      <div class="th-bg-orb orb-sand"></div>

      <div class="th-bg-marquee marquee-1">
        <div class="th-bg-track"><span>${marqueeText.repeat(4)}</span><span>${marqueeText.repeat(4)}</span></div>
      </div>
      <div class="th-bg-marquee marquee-2">
        <div class="th-bg-track reverse"><span>${marqueeText.repeat(4)}</span><span>${marqueeText.repeat(4)}</span></div>
      </div>
      <div class="th-bg-marquee marquee-3">
        <div class="th-bg-track"><span>${marqueeText.repeat(4)}</span><span>${marqueeText.repeat(4)}</span></div>
      </div>

      <!-- Subtle floating thrift hangers & price tags -->
      <svg class="th-bg-float float-1" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M32 16a5 5 0 1 1 5-5c0 4-5 5-5 10L8 40a3 3 0 0 0 2 5h44a3 3 0 0 0 2-5L32 21"/>
      </svg>
      <svg class="th-bg-float float-2" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M22 10h20l10 10v34H12V20l10-10z"/>
        <circle cx="32" cy="20" r="3"/>
        <rect x="22" y="30" width="8" height="8"/>
        <rect x="34" y="30" width="8" height="8"/>
        <rect x="22" y="42" width="8" height="8"/>
      </svg>
      <svg class="th-bg-float float-3" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M18 18L36 10l14 14-24 28-14-14z"/>
        <circle cx="35" cy="21" r="3"/>
      </svg>
      <svg class="th-bg-float float-4" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M32 16a5 5 0 1 1 5-5c0 4-5 5-5 10L8 40a3 3 0 0 0 2 5h44a3 3 0 0 0 2-5L32 21"/>
      </svg>
      <svg class="th-bg-float float-5" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M12 40l10-18h14l6 8h10a4 4 0 0 1 4 4v6H12z"/>
        <line x1="12" y1="45" x2="56" y2="45"/>
      </svg>
      <svg class="th-bg-float float-6" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M22 10h20l10 10v34H12V20l10-10z"/>
        <circle cx="32" cy="20" r="3"/>
      </svg>

      <div class="th-bg-grain"></div>
    `;

    document.body.prepend(layer);
  }

  function spawnAuthParticles() {
    const host = document.getElementById('authHeroParticles');
    if (!host || host.children.length > 0) return;
    const count = 18;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i += 1) {
      const mote = document.createElement('span');
      mote.className = 'auth-mote';
      const size = (1.8 + Math.random() * 3.4).toFixed(1);
      mote.style.left = `${(4 + Math.random() * 92).toFixed(1)}%`;
      mote.style.bottom = `${(-4 + Math.random() * 35).toFixed(1)}%`;
      mote.style.width = `${size}px`;
      mote.style.height = `${size}px`;
      mote.style.opacity = (0.2 + Math.random() * 0.5).toFixed(2);
      mote.style.animationDuration = `${(6 + Math.random() * 8).toFixed(1)}s`;
      mote.style.animationDelay = `${(-Math.random() * 12).toFixed(1)}s`;
      frag.appendChild(mote);
    }
    host.appendChild(frag);
  }

  function bindAuthHeroParallax() {
    const hero = document.getElementById('authHero');
    const bgWrap = document.getElementById('authHeroBgWrap') || document.getElementById('authHeroBg');
    const content = document.getElementById('authHeroContent');
    const spot = document.getElementById('authHeroSpotlight');
    if (!hero || !bgWrap || !spot) return;

    hero.addEventListener('mousemove', (e) => {
      const rect = hero.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const dx = (px - 0.5) * 2;
      const dy = (py - 0.5) * 2;
      bgWrap.style.transform = `translate3d(${-dx * 16}px, ${-dy * 12}px, 0) scale(1.04)`;
      if (content) content.style.transform = `translate3d(${dx * 6}px, ${dy * 4}px, 0)`;
      spot.style.background = `radial-gradient(380px circle at ${px * 100}% ${py * 100}%, rgba(235, 182, 134, 0.28), transparent 62%)`;
    });

    hero.addEventListener('mouseleave', () => {
      bgWrap.style.transform = '';
      if (content) content.style.transform = '';
      spot.style.background = '';
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    mountAnimatedBg();
    spawnAuthParticles();
    bindAuthHeroParallax();
  });
  global.ThriftHubBg = { mountAnimatedBg, spawnAuthParticles, bindAuthHeroParallax };
})(window);
