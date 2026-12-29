/**
 * Maskot Skena ThriftHub — "BIMO" (Kucing Streetwear Monochrome + Olive)
 * Animasi halus + suara interaktif "AW!" (Web Audio API) + update berita terbaru.
 */
(function (global) {
  'use strict';

  const QUIPS = [
    'AW! Anti fast-fashion, gas thrifting.',
    'AW! Cek sepatu retro & sling bag baru di katalog!',
    'AW! Hoodie washed + cargo = combo skena aman.',
    'AW! Scan QR hang-tag buat cek ukuran & stok.',
    'AW! Bisa bayar pakai QRIS, Transfer Bank, atau COD.',
    'AW! Ada drop baru nih, klik Info Baru di atas.',
    'AW! Stok selalu real-time tiap ada transaksi.',
    'AW! Pelan-pelan kliknya bro, geli nih.'
  ];

  let audioCtx = null;

  function ensureAudioContext() {
    const Ctx = global.AudioContext || global.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  /**
   * Memutar efek suara lucu "AW!" menggunakan Web Audio API (tanpa file mp3 eksternal).
   * Formant transition: "A" (terbuka) -> "W/U" (menutup naik-turun cepat).
   */
  function playAwSound() {
    try {
      const ctx = ensureAudioContext();
      if (!ctx) return;

      const t = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      // Variasi nada ringan biar nggak monoton tiap klik
      const shift = 0.94 + Math.random() * 0.14;

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';

      // Pitch contour: "AA—" naik lalu turun sedikit "—W!"
      osc1.frequency.setValueAtTime(290 * shift, t);
      osc1.frequency.exponentialRampToValueAtTime(490 * shift, t + 0.085);
      osc1.frequency.exponentialRampToValueAtTime(340 * shift, t + 0.24);

      osc2.frequency.setValueAtTime(580 * shift, t);
      osc2.frequency.exponentialRampToValueAtTime(980 * shift, t + 0.085);
      osc2.frequency.exponentialRampToValueAtTime(640 * shift, t + 0.24);

      // Vowel formant filter: "A" (~950Hz) -> "W/U" (~360Hz)
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(3.6, t);
      filter.frequency.setValueAtTime(980, t);
      filter.frequency.exponentialRampToValueAtTime(1180, t + 0.07);
      filter.frequency.exponentialRampToValueAtTime(380, t + 0.23);

      // Volume envelope cepat & lembut
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      const mix2 = ctx.createGain();
      mix2.gain.setValueAtTime(0.45, t);

      osc1.connect(filter);
      osc2.connect(mix2);
      mix2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 0.29);
      osc2.stop(t + 0.29);

      // Tambahan pop "!" kecil di ujung (biar makin ekspresif)
      const pop = ctx.createOscillator();
      const popGain = ctx.createGain();
      pop.type = 'sine';
      pop.frequency.setValueAtTime(620 * shift, t + 0.09);
      pop.frequency.exponentialRampToValueAtTime(420 * shift, t + 0.16);
      popGain.gain.setValueAtTime(0.001, t + 0.09);
      popGain.gain.linearRampToValueAtTime(0.055, t + 0.11);
      popGain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      pop.connect(popGain);
      popGain.connect(ctx.destination);
      pop.start(t + 0.09);
      pop.stop(t + 0.18);
    } catch (_err) {
      // Abaikan jika browser memblokir autoplay audio
    }
  }

  function createMascotSvg(extraClass = '') {
    return `
      <svg class="skena-mascot-svg ${extraClass}" viewBox="0 0 220 220" width="220" height="220" role="img" aria-label="Bimo, maskot kucing skena ThriftHub">
        <defs>
          <linearGradient id="bimoHoodie" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2c2c2c" />
            <stop offset="100%" stop-color="#171717" />
          </linearGradient>
          <linearGradient id="bimoBeanie" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#69735a" />
            <stop offset="100%" stop-color="#454c3b" />
          </linearGradient>
          <linearGradient id="bimoFur" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f2efe9" />
            <stop offset="100%" stop-color="#d8d3c9" />
          </linearGradient>
        </defs>

        <ellipse class="bimo-shadow" cx="110" cy="202" rx="56" ry="9" fill="rgba(0,0,0,0.48)" />

        <g class="bimo-tail">
          <path d="M148 164 C185 162, 198 134, 182 114 C174 104, 162 108, 165 119 C168 130, 173 142, 146 150 Z" fill="#2b2b2b" stroke="#0c0c0c" stroke-width="3.5" stroke-linejoin="round" />
          <circle cx="176" cy="112" r="5" fill="#b55436" />
        </g>

        <g class="bimo-body">
          <g>
            <path d="M70 192 C66 184, 78 179, 96 180 L100 196 C84 198, 72 197, 70 192 Z" fill="#ebe7df" stroke="#0c0c0c" stroke-width="3.2" />
            <path d="M72 192 L98 193" stroke="#5d6650" stroke-width="2.8" stroke-linecap="round" />
            <path d="M120 196 L124 180 C142 179, 154 184, 150 192 C148 197, 136 198, 120 196 Z" fill="#ebe7df" stroke="#0c0c0c" stroke-width="3.2" />
            <path d="M122 193 L148 192" stroke="#5d6650" stroke-width="2.8" stroke-linecap="round" />
          </g>

          <path d="M78 164 L104 164 L102 183 L76 183 Z" fill="#525a46" stroke="#0c0c0c" stroke-width="3.2" stroke-linejoin="round" />
          <path d="M116 164 L142 164 L144 183 L118 183 Z" fill="#525a46" stroke="#0c0c0c" stroke-width="3.2" stroke-linejoin="round" />

          <path d="M58 122 C58 106, 76 98, 110 98 C144 98, 162 106, 162 122 L158 170 C158 174, 62 174, 62 170 Z" fill="url(#bimoHoodie)" stroke="#0c0c0c" stroke-width="3.5" stroke-linejoin="round" />
          <path d="M84 143 L136 143 L140 164 L80 164 Z" fill="#202020" stroke="#0c0c0c" stroke-width="2.8" stroke-linejoin="round" />
          <path d="M98 111 L96 134" stroke="#d8d3c9" stroke-width="3" stroke-linecap="round" />
          <path d="M122 111 L124 134" stroke="#d8d3c9" stroke-width="3" stroke-linecap="round" />
          <circle cx="96" cy="135" r="2.6" fill="#b55436" />
          <circle cx="124" cy="135" r="2.6" fill="#b55436" />
          <text x="110" y="131" text-anchor="middle" fill="#f2efe9" font-family="Anton, Impact, sans-serif" font-size="14" letter-spacing="1.4">TH</text>

          <g>
            <path d="M62 118 C42 124, 38 148, 49 158 C56 164, 66 158, 66 146" fill="#262626" stroke="#0c0c0c" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
            <circle cx="52" cy="156" r="9" fill="url(#bimoFur)" stroke="#0c0c0c" stroke-width="2.8" />
          </g>

          <g class="bimo-paw">
            <path d="M158 118 C176 112, 186 96, 182 82 C179 74, 169 76, 167 86 C165 96, 158 106, 150 112" fill="#262626" stroke="#0c0c0c" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
            <circle cx="176" cy="79" r="9" fill="url(#bimoFur)" stroke="#0c0c0c" stroke-width="2.8" />
            <circle cx="176" cy="80" r="3" fill="#b55436" opacity="0.85" />
          </g>

          <g class="bimo-tag">
            <line x1="138" y1="108" x2="148" y2="128" stroke="#d8d3c9" stroke-width="1.8" />
            <rect x="142" y="128" width="22" height="28" rx="2.5" fill="#f2efe9" stroke="#0c0c0c" stroke-width="2.2" />
            <circle cx="153" cy="134" r="1.8" fill="#0c0c0c" />
            <rect x="147" y="139" width="5" height="5" fill="#141414" />
            <rect x="154" y="139" width="5" height="5" fill="#141414" />
            <rect x="147" y="146" width="5" height="5" fill="#141414" />
            <rect x="154" y="146" width="3" height="3" fill="#b55436" />
          </g>

          <g class="bimo-head">
            <path d="M68 62 L62 28 L92 48 Z" fill="url(#bimoFur)" stroke="#0c0c0c" stroke-width="3.5" stroke-linejoin="round" />
            <path d="M72 56 L68 38 L85 49 Z" fill="#b55436" opacity="0.72" />
            <path d="M152 62 L158 28 L128 48 Z" fill="url(#bimoFur)" stroke="#0c0c0c" stroke-width="3.5" stroke-linejoin="round" />
            <path d="M148 56 L152 38 L135 49 Z" fill="#b55436" opacity="0.72" />

            <ellipse cx="110" cy="80" rx="46" ry="38" fill="url(#bimoFur)" stroke="#0c0c0c" stroke-width="3.5" />

            <path d="M64 68 C64 34, 156 34, 156 68 Z" fill="url(#bimoBeanie)" stroke="#0c0c0c" stroke-width="3.5" stroke-linejoin="round" />
            <rect x="60" y="57" width="100" height="17" rx="8" fill="#525a46" stroke="#0c0c0c" stroke-width="3.5" />
            <line x1="80" y1="59" x2="80" y2="72" stroke="#373c2f" stroke-width="1.8" />
            <line x1="94" y1="59" x2="94" y2="72" stroke="#373c2f" stroke-width="1.8" />
            <line x1="126" y1="59" x2="126" y2="72" stroke="#373c2f" stroke-width="1.8" />
            <line x1="140" y1="59" x2="140" y2="72" stroke="#373c2f" stroke-width="1.8" />
            <rect x="100" y="59" width="20" height="13" rx="2" fill="#141414" stroke="#0c0c0c" stroke-width="1.8" />
            <text x="110" y="69" text-anchor="middle" fill="#f2efe9" font-family="JetBrains Mono, monospace" font-weight="700" font-size="8">TH</text>

            <g class="bimo-eyes">
              <circle cx="91" cy="86" r="10.5" fill="#121212" stroke="#0c0c0c" stroke-width="2.8" />
              <circle cx="129" cy="86" r="10.5" fill="#121212" stroke="#0c0c0c" stroke-width="2.8" />
              <line x1="101.5" y1="86" x2="118.5" y2="86" stroke="#d8d3c9" stroke-width="2.4" />
              <path d="M85 82 L91 88" stroke="#f2efe9" stroke-width="2" stroke-linecap="round" opacity="0.65" />
              <path d="M123 82 L129 88" stroke="#f2efe9" stroke-width="2" stroke-linecap="round" opacity="0.65" />
            </g>

            <line x1="60" y1="90" x2="76" y2="92" stroke="#0c0c0c" stroke-width="2" stroke-linecap="round" />
            <line x1="61" y1="97" x2="76" y2="96" stroke="#0c0c0c" stroke-width="2" stroke-linecap="round" />
            <line x1="160" y1="90" x2="144" y2="92" stroke="#0c0c0c" stroke-width="2" stroke-linecap="round" />
            <line x1="159" y1="97" x2="144" y2="96" stroke="#0c0c0c" stroke-width="2" stroke-linecap="round" />

            <path d="M106 96 L114 96 L110 101 Z" fill="#b55436" />
            <path d="M102 103 Q110 109 119 102" fill="none" stroke="#0c0c0c" stroke-width="2.4" stroke-linecap="round" />
          </g>
        </g>
      </svg>
    `;
  }

  function showPopTag(hostEl, text = 'AW!') {
    if (!hostEl) return;
    const tag = document.createElement('span');
    tag.className = 'bimo-sfx-pop';
    tag.textContent = text;
    hostEl.appendChild(tag);
    setTimeout(() => tag.remove(), 750);
  }

  function mountHeroMascot() {
    const slot = document.getElementById('authHeroMascot');
    if (!slot) return;
    slot.innerHTML = createMascotSvg('hero-size');
    slot.addEventListener('click', () => {
      playAwSound();
      showPopTag(slot, 'AW!');
      slot.classList.remove('bimo-bounce');
      void slot.offsetWidth;
      slot.classList.add('bimo-bounce');
    });
  }

  function mountFloatingMascot() {
    if (document.getElementById('floatingMascot')) return;
    let quipIndex = 0;
    let hideTimer = null;

    const wrap = document.createElement('div');
    wrap.id = 'floatingMascot';
    wrap.className = 'floating-mascot no-print';
    wrap.innerHTML = `
      <div class="mascot-bubble" id="mascotBubble" role="status" aria-live="polite"></div>
      <button type="button" class="mascot-toggle-btn" id="mascotToggleBtn" title="Sembunyikan/tampilkan Bimo">&times;</button>
      <button type="button" class="mascot-trigger" id="mascotTrigger" title="Klik Bimo! (AW!)">
        ${createMascotSvg('mini-size')}
      </button>
    `;
    document.body.appendChild(wrap);

    const trigger = wrap.querySelector('#mascotTrigger');
    const bubble = wrap.querySelector('#mascotBubble');
    const toggleBtn = wrap.querySelector('#mascotToggleBtn');

    function speak(text) {
      bubble.textContent = text;
      bubble.classList.add('open');
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => bubble.classList.remove('open'), 4000);
    }

    trigger.addEventListener('click', () => {
      playAwSound();
      showPopTag(wrap, 'AW!');
      trigger.classList.remove('bimo-bounce');
      void trigger.offsetWidth;
      trigger.classList.add('bimo-bounce');
      speak(QUIPS[quipIndex % QUIPS.length]);
      quipIndex += 1;
    });

    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const minimized = wrap.classList.toggle('minimized');
      toggleBtn.textContent = minimized ? '+' : '×';
      bubble.classList.remove('open');
    });
  }

  function setFloatingVisible(visible) {
    const wrap = document.getElementById('floatingMascot');
    if (!wrap) return;
    wrap.style.display = visible ? 'flex' : 'none';
  }

  global.ThriftHubMascot = {
    createMascotSvg,
    playAwSound,
    showPopTag,
    mountHeroMascot,
    mountFloatingMascot,
    setFloatingVisible
  };

  document.addEventListener('DOMContentLoaded', () => {
    mountHeroMascot();
    mountFloatingMascot();
    // Mulai tersembunyi bila layar login sedang tampil agar tidak double maskot
    const gate = document.getElementById('authGate');
    if (gate && gate.style.display !== 'none') setFloatingVisible(false);
  });
})(window);
