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

  function bindAuthHeroParallax() {
    const hero = document.getElementById('authHero');
    const bg = document.getElementById('authHeroBg');
    const content = document.getElementById('authHeroContent');
    const spot = document.getElementById('authHeroSpotlight');
    if (!hero || !bg || !spot) return;

    hero.addEventListener('mousemove', (e) => {
      const rect = hero.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const dx = (px - 0.5) * 2;
      const dy = (py - 0.5) * 2;
      bg.style.transform = `translate3d(${-dx * 14}px, ${-dy * 10}px, 0) scale(1.08)`;
      if (content) content.style.transform = `translate3d(${dx * 6}px, ${dy * 4}px, 0)`;
      spot.style.background = `radial-gradient(360px circle at ${px * 100}% ${py * 100}%, rgba(230, 178, 130, 0.25), transparent 62%)`;
    });

    hero.addEventListener('mouseleave', () => {
      bg.style.transform = '';
      if (content) content.style.transform = '';
      spot.style.background = '';
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    mountAnimatedBg();
    bindAuthHeroParallax();
  });
  global.ThriftHubBg = { mountAnimatedBg, bindAuthHeroParallax };
})(window);
