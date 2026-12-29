/**
 * Maskot Skena ThriftHub — "BIMO" (Chibi Streetwear Boy Edition)
 * Ekspresif (5 mood), eye-tracking kursor, animasi idle/chain-swing, dan suara "AW!".
 */
(function (global) {
  'use strict';

  const MOODS = ['chill', 'happy', 'hyped', 'smug', 'alert'];

  const ALL_CLIPS = [
    { src: 'audio/bimo/frikitiw.mp3?v=2',   mood: 'smug',  sfx: 'FRIKITIW!', text: 'Kamu free nggak? Frikitiw!' },
    { src: 'audio/bimo/gas-bro.mp3?v=2',    mood: 'hyped', sfx: 'GAS BRO!',  text: 'Gas bro!' },
    { src: 'audio/bimo/baju-keren.mp3?v=2', mood: 'alert', sfx: 'KEREN!',    text: 'Eh, bajunya ada yang keren loh!' }
  ];

  const MOOD_META = {
    chill: { label: 'Chill', sfx: 'FRIKITIW!', clips: ['audio/bimo/frikitiw.mp3'] },
    happy: { label: 'Happy', sfx: 'GAS BRO!',  clips: ['audio/bimo/gas-bro.mp3'] },
    hyped: { label: 'Hyped', sfx: 'GAS BRO!',  clips: ['audio/bimo/gas-bro.mp3'] },
    smug:  { label: 'Smug',  sfx: 'FRIKITIW!', clips: ['audio/bimo/frikitiw.mp3'] },
    alert: { label: 'Alert', sfx: 'KEREN!',    clips: ['audio/bimo/baju-keren.mp3'] }
  };

  let currentVoiceAudio = null;
  let globalClipIdx = 0;
  const clipCursor = {};

  const QUIPS = [
    { mood: 'smug',  text: 'Kamu free nggak? Frikitiw!' },
    { mood: 'hyped', text: 'Gas bro! Drop baru udah ready.' },
    { mood: 'alert', text: 'Eh, bajunya ada yang keren loh!' },
    { mood: 'chill', text: 'Jangan rindu, berat. Yang enteng checkout jaket di sini.' },
    { mood: 'happy', text: 'Gas bro! Bayar pake QRIS, Transfer, atau COD.' },
    { mood: 'smug',  text: 'Kamu tau nggak bedanya kamu sama barang thrift ini? Sama-sama cuma ada satu.' }
  ];

  let audioCtx = null;
  let svgInstanceCounter = 0;
  let soundMuted = false;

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
   * Memutar rekaman suara ASLI dari tim (frikitiw, gas-bro, baju-keren).
   */
  function speakVoiceLine(_text, mood) {
    if (soundMuted) return;
    try {
      let src = '';
      if (mood && MOOD_META[mood] && MOOD_META[mood].clips.length) {
        const clips = MOOD_META[mood].clips;
        const idx = (clipCursor[mood] || 0) % clips.length;
        clipCursor[mood] = idx + 1;
        src = clips[idx] + '?v=2';
      } else {
        const item = ALL_CLIPS[globalClipIdx % ALL_CLIPS.length];
        globalClipIdx += 1;
        src = item.src;
      }

      if (currentVoiceAudio) {
        currentVoiceAudio.pause();
        currentVoiceAudio.currentTime = 0;
      }
      const audio = new Audio(src);
      audio.volume = 1.0;
      currentVoiceAudio = audio;
      audio.play().catch(() => {
        // Fallback diam jika autoplay diblokir
      });
    } catch (_err) {
      // Abaikan error pemutaran audio
    }
  }

  function playAwSound(mood) {
    if (soundMuted) return;
    try {
      const ctx = ensureAudioContext();
      if (!ctx) return;

      const t = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      // Kontur formant berbeda tiap mood (chill/yo, happy/aww, hyped/gas, smug/goks, alert/ehh)
      const profiles = {
        chill: { f1: [240, 340, 260], f2: [480, 680, 500], q: 3.0, fm: [700, 920, 460], dur: 0.24 },
        happy: { f1: [300, 520, 360], f2: [600, 1040, 700], q: 3.5, fm: [980, 1320, 400], dur: 0.28 },
        hyped: { f1: [340, 640, 480], f2: [680, 1280, 920], q: 3.8, fm: [1100, 1650, 620], dur: 0.26 },
        smug:  { f1: [250, 390, 290], f2: [500, 780, 560], q: 3.2, fm: [840, 1080, 520], dur: 0.27 },
        alert: { f1: [380, 700, 560], f2: [760, 1400, 1080], q: 4.0, fm: [1200, 1800, 720], dur: 0.22 }
      };
      const pr = profiles[mood] || profiles.happy;
      const jitter = 0.96 + Math.random() * 0.08;

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';

      osc1.frequency.setValueAtTime(pr.f1[0] * jitter, t);
      osc1.frequency.exponentialRampToValueAtTime(pr.f1[1] * jitter, t + 0.08);
      osc1.frequency.exponentialRampToValueAtTime(pr.f1[2] * jitter, t + pr.dur);

      osc2.frequency.setValueAtTime(pr.f2[0] * jitter, t);
      osc2.frequency.exponentialRampToValueAtTime(pr.f2[1] * jitter, t + 0.08);
      osc2.frequency.exponentialRampToValueAtTime(pr.f2[2] * jitter, t + pr.dur);

      filter.type = 'bandpass';
      filter.Q.setValueAtTime(pr.q, t);
      filter.frequency.setValueAtTime(pr.fm[0], t);
      filter.frequency.exponentialRampToValueAtTime(pr.fm[1], t + 0.07);
      filter.frequency.exponentialRampToValueAtTime(pr.fm[2], t + pr.dur);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.1, t + pr.dur * 0.48);
      gain.gain.exponentialRampToValueAtTime(0.001, t + pr.dur + 0.03);

      const mix2 = ctx.createGain();
      mix2.gain.setValueAtTime(0.45, t);

      osc1.connect(filter);
      osc2.connect(mix2);
      mix2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + pr.dur + 0.04);
      osc2.stop(t + pr.dur + 0.04);

      // Streetwear bass-kick thump ringan biar makin punchy
      const kick = ctx.createOscillator();
      const kickGain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(155, t);
      kick.frequency.exponentialRampToValueAtTime(52, t + 0.11);
      kickGain.gain.setValueAtTime(0.001, t);
      kickGain.gain.linearRampToValueAtTime(0.12, t + 0.01);
      kickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      kick.connect(kickGain);
      kickGain.connect(ctx.destination);
      kick.start(t);
      kick.stop(t + 0.14);
    } catch (_err) {
      // Abaikan jika browser memblokir autoplay audio
    }
  }

  /**
   * Membuat SVG maskot Bimo versi Chibi Streetwear Skena lengkap dengan 5 ekspresi wajah.
   */
  function createMascotSvg(extraClass = '', initialMood = 'chill') {
    svgInstanceCounter += 1;
    const uid = `bm${svgInstanceCounter}`;
    const mood = MOODS.includes(initialMood) ? initialMood : 'chill';

    return `
      <svg class="skena-mascot-svg ${extraClass}" data-mood="${mood}" viewBox="0 0 220 278" width="220" height="278" role="img" aria-label="Bimo, maskot streetwear skena ThriftHub">
        <defs>
          <linearGradient id="${uid}-tee" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#29292c" />
            <stop offset="100%" stop-color="#141416" />
          </linearGradient>
          <linearGradient id="${uid}-pants" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#222327" />
            <stop offset="55%" stop-color="#141518" />
            <stop offset="100%" stop-color="#0d0d0f" />
          </linearGradient>
          <linearGradient id="${uid}-skin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fbe4d2" />
            <stop offset="100%" stop-color="#e8c3a8" />
          </linearGradient>
          <linearGradient id="${uid}-cap" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2e2f34" />
            <stop offset="100%" stop-color="#141416" />
          </linearGradient>
          <linearGradient id="${uid}-metal" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f1f2f4" />
            <stop offset="100%" stop-color="#9a9da3" />
          </linearGradient>
        </defs>

        <!-- Ground shadow -->
        <ellipse class="bimo-shadow" cx="112" cy="264" rx="70" ry="7.5" fill="rgba(0,0,0,0.52)" />
        <path d="M26 264 L62 263 M162 263 L198 264" stroke="rgba(0,0,0,0.4)" stroke-width="2.2" stroke-linecap="round" />

        <!-- Whole character float group -->
        <g class="bimo-body">
          <!-- Chunky Skate Sneakers -->
          <g class="bimo-shoes">
            <!-- Left sneaker -->
            <path d="M62 246 C62 235, 76 232, 98 232 C110 232, 114 238, 114 248 L113 259 C113 262, 62 262, 62 259 Z" fill="#1b1c20" stroke="#09090b" stroke-width="3.2" stroke-linejoin="round" />
            <path d="M66 244 C73 240, 95 240, 108 245" fill="none" stroke="#eceae4" stroke-width="4" stroke-linecap="round" />
            <path d="M61 255 L114 255 L113 260 C113 262, 62 262, 62 260 Z" fill="#e6e4de" stroke="#09090b" stroke-width="2.6" />
            <path d="M74 236 L88 236" stroke="#d5d2ca" stroke-width="2.4" stroke-linecap="round" />

            <!-- Right sneaker -->
            <path d="M112 248 C112 238, 118 232, 134 232 C156 232, 168 236, 168 248 L167 259 C167 262, 112 262, 112 259 Z" fill="#1b1c20" stroke="#09090b" stroke-width="3.2" stroke-linejoin="round" />
            <path d="M118 245 C132 240, 152 240, 163 244" fill="none" stroke="#eceae4" stroke-width="4" stroke-linecap="round" />
            <path d="M111 255 L168 255 L167 260 C167 262, 112 262, 112 260 Z" fill="#e6e4de" stroke="#09090b" stroke-width="2.6" />
            <path d="M138 236 L154 236" stroke="#d5d2ca" stroke-width="2.4" stroke-linecap="round" />
          </g>

          <!-- Baggy Wide-Leg Streetwear Pants -->
          <g class="bimo-pants">
            <path d="M74 156 L146 156 L158 214 L166 238 C166 243, 148 248, 115 245 L110 198 L106 245 C76 248, 60 244, 59 238 L67 212 Z" fill="url(#${uid}-pants)" stroke="#09090b" stroke-width="3.4" stroke-linejoin="round" />
            <!-- White contrast stitching -->
            <path d="M84 162 L75 239" fill="none" stroke="#f0ede6" stroke-width="1.5" stroke-dasharray="1 0" opacity="0.82" />
            <path d="M110 170 L110 196" fill="none" stroke="#f0ede6" stroke-width="1.4" opacity="0.72" />
            <path d="M77 166 Q88 176 92 162" fill="none" stroke="#f0ede6" stroke-width="1.4" opacity="0.75" />
            <path d="M126 162 Q130 176 142 166" fill="none" stroke="#f0ede6" stroke-width="1.4" opacity="0.75" />
            <!-- Baggy fold lines & cuff highlights -->
            <path d="M70 226 Q88 220 105 228" fill="none" stroke="#f0ede6" stroke-width="1.2" opacity="0.45" />
            <path d="M116 228 Q136 220 158 226" fill="none" stroke="#f0ede6" stroke-width="1.2" opacity="0.45" />
            <path d="M62 238 Q84 246 107 240" fill="none" stroke="#2d2f35" stroke-width="2" />
            <path d="M113 240 Q140 246 164 238" fill="none" stroke="#2d2f35" stroke-width="2" />

            <!-- Leather Belt + Silver Buckle -->
            <rect x="75" y="151" width="70" height="10" rx="2" fill="#131315" stroke="#09090b" stroke-width="2.4" />
            <rect x="103" y="149" width="16" height="13" rx="2" fill="url(#${uid}-metal)" stroke="#09090b" stroke-width="2" />
            <rect x="106.5" y="152" width="9" height="7" rx="1" fill="#1b1c20" />
            <line x1="108" y1="155.5" x2="112" y2="155.5" stroke="#d8dade" stroke-width="1.6" />
          </g>

          <!-- Swinging Wallet Chain & Silver Key -->
          <g class="bimo-chain">
            <path d="M84 160 Q72 184 95 170" fill="none" stroke="#c8cbd0" stroke-width="2.3" stroke-dasharray="3.2 2.4" stroke-linecap="round" />
            <path d="M89 160 Q77 190 99 175" fill="none" stroke="#9ea2a8" stroke-width="1.8" stroke-dasharray="2.5 2.5" stroke-linecap="round" />
            <!-- Key ring + tiny key -->
            <circle cx="96" cy="166" r="2.6" fill="none" stroke="#e2e4e8" stroke-width="1.5" />
            <line x1="96" y1="168.5" x2="96" y2="181" stroke="#d6d9de" stroke-width="2" stroke-linecap="round" />
            <line x1="96" y1="176.5" x2="99.5" y2="176.5" stroke="#d6d9de" stroke-width="1.8" stroke-linecap="round" />
            <line x1="96" y1="180" x2="99.5" y2="180" stroke="#d6d9de" stroke-width="1.8" stroke-linecap="round" />
            <!-- Olive thrift charm -->
            <path d="M80 169 L85 166 L85 174 L80 177 Z" fill="#5d6650" stroke="#09090b" stroke-width="1.5" />
          </g>

          <!-- Raised Right Arm behind head (smooth rounded chibi curve matching reference) -->
          <g class="bimo-arm-raised">
            <path d="M84 96 C60 88, 39 76, 46 61 C52 48, 69 49, 82 52" fill="none" stroke="#09090b" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M84 96 C60 88, 39 76, 46 61 C52 48, 69 49, 82 52" fill="none" stroke="url(#${uid}-skin)" stroke-width="13.5" stroke-linecap="round" stroke-linejoin="round" />
            <!-- Studded black wristband -->
            <g transform="translate(74,50) rotate(12)">
              <rect x="-5.5" y="-8.5" width="11.5" height="17.5" rx="3" fill="#141416" stroke="#09090b" stroke-width="2" />
              <circle cx="0.2" cy="-4.2" r="1.4" fill="#d9dce0" />
              <circle cx="0.2" cy="0.3" r="1.4" fill="#d9dce0" />
              <circle cx="0.2" cy="4.8" r="1.4" fill="#d9dce0" />
            </g>
          </g>

          <!-- Relaxed Left Arm + Double Studded Bracelets -->
          <g class="bimo-arm-left">
            <path d="M139 102 L149 148 L149 162" fill="none" stroke="#09090b" stroke-width="17" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M139 102 L149 148 L149 162" fill="none" stroke="url(#${uid}-skin)" stroke-width="11.5" stroke-linecap="round" stroke-linejoin="round" />
            <!-- Hand -->
            <path d="M142 158 L156 158 L158 172 L150 176 L142 170 Z" fill="url(#${uid}-skin)" stroke="#09090b" stroke-width="2.6" stroke-linejoin="round" />
            <!-- Double studded black bracelets -->
            <rect x="139.5" y="142" width="16" height="6" rx="2" fill="#141416" stroke="#09090b" stroke-width="1.8" />
            <circle cx="143.5" cy="145" r="1.1" fill="#e0e2e6" />
            <circle cx="147.5" cy="145" r="1.1" fill="#e0e2e6" />
            <circle cx="151.5" cy="145" r="1.1" fill="#e0e2e6" />
            <rect x="140.5" y="150" width="16" height="6" rx="2" fill="#141416" stroke="#09090b" stroke-width="1.8" />
            <circle cx="144.5" cy="153" r="1.1" fill="#e0e2e6" />
            <circle cx="148.5" cy="153" r="1.1" fill="#e0e2e6" />
            <circle cx="152.5" cy="153" r="1.1" fill="#e0e2e6" />
          </g>

          <!-- Oversized Black Streetwear Graphic Tee -->
          <g class="bimo-torso">
            <path d="M77 86 L138 86 L154 114 L142 124 L145 154 C145 158, 75 158, 75 154 L76 116 L60 98 Z" fill="url(#${uid}-tee)" stroke="#09090b" stroke-width="3.4" stroke-linejoin="round" />
            <!-- Graffiti-style skena graphic (terracotta, bone, olive, smoke) -->
            <path d="M90 116 Q98 102 106 118 Q112 132 101 134" fill="none" stroke="#c75b39" stroke-width="3.5" stroke-linecap="round" />
            <path d="M89 125 L110 112" fill="none" stroke="#c75b39" stroke-width="2.6" stroke-linecap="round" />
            <path d="M107 109 Q116 122 109 138 Q121 124 126 110" fill="none" stroke="#e4b85e" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M121 116 Q134 112 130 128 Q124 138 134 134" fill="none" stroke="#7c876c" stroke-width="3.2" stroke-linecap="round" />
            <path d="M95 107 Q112 101 128 106" fill="none" stroke="#858890" stroke-width="2.2" stroke-linecap="round" opacity="0.85" />
            <path d="M104 122 L120 124" fill="none" stroke="#f2efe9" stroke-width="2" stroke-linecap="round" opacity="0.7" />
          </g>

          <!-- Crossbody Sling Bag + TH Logo -->
          <g class="bimo-bag">
            <path d="M132 88 L78 130" stroke="#09090b" stroke-width="6.5" stroke-linecap="round" />
            <path d="M132 88 L78 130" stroke="#242529" stroke-width="3" stroke-linecap="round" />
            <path d="M62 126 L80 122 L84 156 L66 154 C61 153, 59 134, 62 126 Z" fill="#17181b" stroke="#09090b" stroke-width="3" stroke-linejoin="round" />
            <text x="72" y="143" text-anchor="middle" fill="#f2efe9" font-family="Anton, Impact, sans-serif" font-size="9" letter-spacing="0.4" transform="rotate(-8 72 143)">TH</text>
          </g>

          <!-- Silver Chain Necklace + Tag Pendant -->
          <g class="bimo-necklace">
            <path d="M97 86 Q109 116 121 86" fill="none" stroke="#d5d8de" stroke-width="2" stroke-linecap="round" />
            <line x1="109" y1="103" x2="109" y2="118" stroke="#e4e6ea" stroke-width="2" stroke-linecap="round" />
            <line x1="105" y1="109" x2="113" y2="109" stroke="#e4e6ea" stroke-width="2" stroke-linecap="round" />
          </g>

          <!-- Neck -->
          <rect x="101" y="76" width="16" height="14" rx="4" fill="url(#${uid}-skin)" stroke="#09090b" stroke-width="2.6" />

          <!-- Expressive Head Group (outer animates tilt, inner scales chibi proportions) -->
          <g class="bimo-head">
          <g transform="translate(109 66) scale(1.1) translate(-109 -66)">
            <!-- Ears -->
            <ellipse cx="77" cy="60" rx="6.5" ry="8" fill="url(#${uid}-skin)" stroke="#09090b" stroke-width="2.8" />
            <path d="M76 57 Q79 60 76 63" fill="none" stroke="#c39778" stroke-width="1.6" stroke-linecap="round" />
            <ellipse cx="141" cy="60" rx="6.5" ry="8" fill="url(#${uid}-skin)" stroke="#09090b" stroke-width="2.8" />
            <path d="M142 57 Q139 60 142 63" fill="none" stroke="#c39778" stroke-width="1.6" stroke-linecap="round" />

            <!-- Face shape -->
            <path d="M80 46 C80 28, 138 28, 138 46 L138 62 C138 78, 125 86, 109 86 C93 86, 80 78, 80 62 Z" fill="url(#${uid}-skin)" stroke="#09090b" stroke-width="3.2" />

            <!-- Subtle blush (visible in happy/hyped) -->
            <g class="bimo-blush">
              <ellipse cx="90" cy="68" rx="6" ry="3.2" fill="#e07b67" opacity="0.45" />
              <ellipse cx="128" cy="68" rx="6" ry="3.2" fill="#e07b67" opacity="0.45" />
            </g>

            <!-- Nose -->
            <path d="M109 64 L107.5 68 L110.5 68" fill="none" stroke="#9e7459" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />

            <!-- ===== MOOD: CHILL (default cool skena gaze) ===== -->
            <g class="bimo-face face-chill">
              <g class="bimo-eyes">
                <ellipse cx="95" cy="59" rx="7.2" ry="6.2" fill="#fff" stroke="#09090b" stroke-width="2.2" />
                <ellipse cx="123" cy="59" rx="7.2" ry="6.2" fill="#fff" stroke="#09090b" stroke-width="2.2" />
                <g class="bimo-pupils">
                  <circle cx="96" cy="60" r="4.1" fill="#181210" />
                  <circle cx="97.5" cy="58.2" r="1.3" fill="#fff" />
                  <circle cx="122" cy="60" r="4.1" fill="#181210" />
                  <circle cx="123.5" cy="58.2" r="1.3" fill="#fff" />
                </g>
                <!-- Cool half-lid -->
                <path d="M87 56 L103 56" stroke="#09090b" stroke-width="2.8" stroke-linecap="round" />
                <path d="M115 56 L131 56" stroke="#09090b" stroke-width="2.8" stroke-linecap="round" />
              </g>
              <path d="M86 50 Q94 48 103 51" fill="none" stroke="#09090b" stroke-width="3" stroke-linecap="round" />
              <path d="M115 51 Q124 48 132 50" fill="none" stroke="#09090b" stroke-width="3" stroke-linecap="round" />
              <path d="M103 75 Q110 76 116 74" fill="none" stroke="#09090b" stroke-width="2.2" stroke-linecap="round" />
            </g>

            <!-- ===== MOOD: HAPPY (bright smile & arched eyes) ===== -->
            <g class="bimo-face face-happy">
              <path d="M88 60 Q95 52 102 60" fill="none" stroke="#09090b" stroke-width="3" stroke-linecap="round" />
              <path d="M116 60 Q123 52 130 60" fill="none" stroke="#09090b" stroke-width="3" stroke-linecap="round" />
              <path d="M87 49 Q95 45 103 49" fill="none" stroke="#09090b" stroke-width="2.8" stroke-linecap="round" />
              <path d="M115 49 Q123 45 131 49" fill="none" stroke="#09090b" stroke-width="2.8" stroke-linecap="round" />
              <path d="M101 73 Q109 82 117 73 Z" fill="#b55436" stroke="#09090b" stroke-width="2" stroke-linejoin="round" />
            </g>

            <!-- ===== MOOD: HYPED (sparkle wide eyes & open cheer mouth) ===== -->
            <g class="bimo-face face-hyped">
              <ellipse cx="95" cy="59" rx="7.6" ry="7.2" fill="#fff" stroke="#09090b" stroke-width="2.2" />
              <ellipse cx="123" cy="59" rx="7.6" ry="7.2" fill="#fff" stroke="#09090b" stroke-width="2.2" />
              <g class="bimo-pupils">
                <circle cx="95" cy="59" r="4.6" fill="#181210" />
                <path d="M95 55 L96 58 L99 59 L96 60 L95 63 L94 60 L91 59 L94 58 Z" fill="#f7e29a" />
                <circle cx="123" cy="59" r="4.6" fill="#181210" />
                <path d="M123 55 L124 58 L127 59 L124 60 L123 63 L122 60 L119 59 L122 58 Z" fill="#f7e29a" />
              </g>
              <path d="M86 46 Q94 42 103 46" fill="none" stroke="#09090b" stroke-width="2.8" stroke-linecap="round" />
              <path d="M115 46 Q124 42 132 46" fill="none" stroke="#09090b" stroke-width="2.8" stroke-linecap="round" />
              <ellipse cx="109" cy="75.5" rx="7" ry="5.2" fill="#b55436" stroke="#09090b" stroke-width="2" />
              <path d="M104 73.5 Q109 75.5 114 73.5" stroke="#fff" stroke-width="1.8" stroke-linecap="round" />
            </g>

            <!-- ===== MOOD: SMUG (wink + confident smirk) ===== -->
            <g class="bimo-face face-smug">
              <ellipse cx="95" cy="59" rx="7.1" ry="5.8" fill="#fff" stroke="#09090b" stroke-width="2.2" />
              <g class="bimo-pupils">
                <circle cx="97" cy="59.5" r="3.9" fill="#181210" />
                <circle cx="98.3" cy="58" r="1.2" fill="#fff" />
              </g>
              <path d="M87 56 L103 55.5" stroke="#09090b" stroke-width="2.8" stroke-linecap="round" />
              <path d="M116 59 Q123 54 130 59" fill="none" stroke="#09090b" stroke-width="3" stroke-linecap="round" />
              <path d="M86 49 L103 52" fill="none" stroke="#09090b" stroke-width="3" stroke-linecap="round" />
              <path d="M115 48 Q124 45 132 49" fill="none" stroke="#09090b" stroke-width="3" stroke-linecap="round" />
              <path d="M102 75 Q111 78 119 72" fill="none" stroke="#09090b" stroke-width="2.4" stroke-linecap="round" />
            </g>

            <!-- ===== MOOD: ALERT (wide startled eyes + 'O' mouth) ===== -->
            <g class="bimo-face face-alert">
              <ellipse cx="95" cy="59" rx="7.5" ry="7.2" fill="#fff" stroke="#09090b" stroke-width="2.2" />
              <ellipse cx="123" cy="59" rx="7.5" ry="7.2" fill="#fff" stroke="#09090b" stroke-width="2.2" />
              <g class="bimo-pupils">
                <circle cx="95" cy="59" r="3" fill="#181210" />
                <circle cx="123" cy="59" r="3" fill="#181210" />
              </g>
              <path d="M87 45 Q95 41 102 45" fill="none" stroke="#09090b" stroke-width="2.8" stroke-linecap="round" />
              <path d="M116 45 Q123 41 131 45" fill="none" stroke="#09090b" stroke-width="2.8" stroke-linecap="round" />
              <circle cx="109" cy="75.5" r="4" fill="#b55436" stroke="#09090b" stroke-width="2" />
              <!-- Alert sweat/spark -->
              <path d="M144 37 L149 32 M146 43 L152 42" stroke="#e4b85e" stroke-width="2.4" stroke-linecap="round" />
            </g>

            <!-- Messy black bangs peeking under cap -->
            <path d="M77 45 C78 36, 90 36, 92 48 L96 42 L102 51 L108 42 L114 50 L121 41 L126 49 L133 42 L139 51 C141 42, 141 36, 134 33 L82 33 Z" fill="#121215" stroke="#09090b" stroke-width="2.2" stroke-linejoin="round" />

            <!-- Black Streetwear Baseball Cap with Crisp White TH Logo (no seam overlap) -->
            <g class="bimo-cap">
              <path d="M75 43 C75 13, 143 13, 143 43 Z" fill="url(#${uid}-cap)" stroke="#09090b" stroke-width="3.2" stroke-linejoin="round" />
              <!-- Subtle side panel seams clear of center logo -->
              <path d="M90 21 C87 28, 86 35, 88 41" fill="none" stroke="#2c2d32" stroke-width="1.4" />
              <path d="M128 21 C131 28, 132 35, 130 41" fill="none" stroke="#2c2d32" stroke-width="1.4" />
              <circle cx="109" cy="14" r="2.2" fill="#2b2c31" stroke="#09090b" stroke-width="1.5" />
              <!-- Curved visor brim -->
              <path d="M74 42 C96 35, 128 35, 155 43 C158 44, 154 50, 146 49 C125 46, 95 45, 75 47 C71 47, 71 43, 74 42 Z" fill="#101113" stroke="#09090b" stroke-width="2.8" stroke-linejoin="round" />
              <!-- White TH monogram -->
              <text x="109" y="34" text-anchor="middle" fill="#f5f3ee" font-family="'Plus Jakarta Sans', Arial, sans-serif" font-size="11.5" font-weight="800" letter-spacing="0.8">TH</text>
            </g>
          </g>
          </g>
        </g>
      </svg>
    `;
  }

  function setMood(scopeEl, mood) {
    const svg = scopeEl && scopeEl.classList && scopeEl.classList.contains('skena-mascot-svg')
      ? scopeEl
      : (scopeEl ? scopeEl.querySelector('.skena-mascot-svg') : null);
    if (!svg) return;
    const valid = MOODS.includes(mood) ? mood : 'chill';
    svg.setAttribute('data-mood', valid);
  }

  function getRandomMood(exclude) {
    const pool = MOODS.filter((m) => m !== exclude);
    return pool[Math.floor(Math.random() * pool.length)] || 'happy';
  }

  function showPopTag(hostEl, text = 'AW!') {
    if (!hostEl) return;
    const tag = document.createElement('span');
    tag.className = 'bimo-sfx-pop';
    tag.textContent = text;
    hostEl.appendChild(tag);
    setTimeout(() => tag.remove(), 760);
  }

  function bindEyeTracking() {
    if (global.__bimoEyeBound) return;
    global.__bimoEyeBound = true;
    let rafId = 0;
    let mx = 0;
    let my = 0;
    document.addEventListener('mousemove', (e) => {
      mx = e.clientX;
      my = e.clientY;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        document.querySelectorAll('.skena-mascot-svg').forEach((svg) => {
          const rect = svg.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return;
          const cx = rect.left + rect.width * 0.5;
          const cy = rect.top + rect.height * 0.24;
          const dx = mx - cx;
          const dy = my - cy;
          const dist = Math.hypot(dx, dy) || 1;
          const maxShift = 2.6;
          const tx = (dx / dist) * Math.min(maxShift, dist / 60);
          const ty = (dy / dist) * Math.min(maxShift * 0.75, dist / 75);
          svg.querySelectorAll('.bimo-pupils').forEach((p) => {
            p.style.transform = `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px)`;
          });
        });
      });
    }, { passive: true });
  }

  function triggerReaction(hostEl, mood, spokenText) {
    let chosen = mood && MOODS.includes(mood) ? mood : null;
    let customSfx = null;
    if (!chosen) {
      const next = ALL_CLIPS[globalClipIdx % ALL_CLIPS.length];
      globalClipIdx += 1;
      chosen = next.mood;
      customSfx = next.sfx;
      setMood(hostEl, chosen);
      if (spokenText !== false && !soundMuted) {
        try {
          if (currentVoiceAudio) {
            currentVoiceAudio.pause();
            currentVoiceAudio.currentTime = 0;
          }
          const audio = new Audio(next.src);
          audio.volume = 1.0;
          currentVoiceAudio = audio;
          audio.play().catch(() => {});
        } catch (_err) {}
      }
    } else {
      setMood(hostEl, chosen);
      if (spokenText !== false) {
        speakVoiceLine(spokenText, chosen);
      } else {
        playAwSound(chosen);
      }
    }
    const meta = MOOD_META[chosen] || { sfx: 'GAS BRO!' };
    showPopTag(hostEl, customSfx || meta.sfx);
    hostEl.classList.remove('bimo-bounce');
    void hostEl.offsetWidth;
    hostEl.classList.add('bimo-bounce');
    return chosen;
  }

  function toggleMute() {
    soundMuted = !soundMuted;
    if (soundMuted && currentVoiceAudio) {
      try {
        currentVoiceAudio.pause();
        currentVoiceAudio.currentTime = 0;
      } catch (_err) {}
    }
    return soundMuted;
  }

  function isMuted() {
    return soundMuted;
  }

  function mountHeroMascot() {
    const slot = document.getElementById('authHeroMascot');
    if (!slot) return;
    slot.innerHTML = createMascotSvg('hero-size', 'chill');
    slot.title = 'Klik Bimo! (Frikitiw / Gas Bro / Keren Loh)';
    slot.addEventListener('click', () => {
      triggerReaction(slot);
    });
  }

  function mountFloatingMascot() {
    if (document.getElementById('floatingMascot')) return;
    let quipIndex = 0;
    let hideTimer = null;
    let currentMood = 'chill';

    const wrap = document.createElement('div');
    wrap.id = 'floatingMascot';
    wrap.className = 'floating-mascot no-print';
    wrap.innerHTML = `
      <div class="mascot-bubble" id="mascotBubble" role="status" aria-live="polite"></div>
      <button type="button" class="mascot-toggle-btn" id="mascotToggleBtn" title="Sembunyikan/tampilkan Bimo">&times;</button>
      <button type="button" class="mascot-trigger" id="mascotTrigger" title="Klik Bimo! (Ekspresi + AW!)">
        ${createMascotSvg('mini-size', currentMood)}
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
      hideTimer = setTimeout(() => bubble.classList.remove('open'), 4200);
    }

    trigger.addEventListener('click', () => {
      const item = QUIPS[quipIndex % QUIPS.length];
      currentMood = triggerReaction(trigger, item.mood, item.text);
      speak(item.text);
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
    MOODS,
    MOOD_META,
    createMascotSvg,
    setMood,
    getRandomMood,
    triggerReaction,
    speakVoiceLine,
    playAwSound,
    toggleMute,
    isMuted,
    showPopTag,
    mountHeroMascot,
    mountFloatingMascot,
    setFloatingVisible
  };

  document.addEventListener('DOMContentLoaded', () => {
    mountHeroMascot();
    mountFloatingMascot();
    bindEyeTracking();
    const gate = document.getElementById('authGate');
    if (gate && gate.style.display !== 'none') setFloatingVisible(false);
  });
})(window);
