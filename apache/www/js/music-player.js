/**
 * ThriftHub Skena Music Player — Official YouTube IFrame Embed
 * Default track: 2112 - Reality Club (JT0R5mAoHQw)
 * Dipasang di document.body agar lagu terus jalan tanpa putus saat pindah halaman.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'thrifthub_music_track_v1';
  const DEFAULT_TRACK = {
    videoId: 'JT0R5mAoHQw',
    title: '2112',
    artist: 'Reality Club'
  };

  function extractYouTubeId(input) {
    const raw = String(input || '').trim();
    if (!raw) return '';
    if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
    try {
      const u = new URL(raw);
      if (u.hostname.includes('youtu.be')) {
        const id = u.pathname.replace('/', '').slice(0, 11);
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : '';
      }
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
      if (m) return m[1];
    } catch (_err) {
      // Fallback regex below
    }
    const rx = raw.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
    return rx ? rx[1] : '';
  }

  function loadSavedTrack() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && /^[a-zA-Z0-9_-]{11}$/.test(saved.videoId || '')) {
        return {
          videoId: saved.videoId,
          title: String(saved.title || 'Custom Track'),
          artist: String(saved.artist || 'YouTube')
        };
      }
    } catch (_err) {}
    return { ...DEFAULT_TRACK };
  }

  function saveTrack(track) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(track));
    } catch (_err) {}
  }

  function loadYtApi() {
    return new Promise((resolve) => {
      if (global.YT && typeof global.YT.Player === 'function') {
        resolve(global.YT);
        return;
      }
      const prev = global.onYouTubeIframeAPIReady;
      global.onYouTubeIframeAPIReady = () => {
        if (typeof prev === 'function') prev();
        resolve(global.YT);
      };
      if (!document.getElementById('ytIframeApiScript')) {
        const s = document.createElement('script');
        s.id = 'ytIframeApiScript';
        s.src = 'https://www.youtube.com/iframe_api';
        s.async = true;
        document.head.appendChild(s);
      }
    });
  }

  function mountMusicPlayer() {
    if (document.getElementById('thMusicPlayer')) return;

    let currentTrack = loadSavedTrack();
    let player = null;
    let playerReady = false;
    let pendingPlay = false;
    let isPlaying = false;
    let isMuted = false;
    let volume = 70;
    let minimized = false;
    let expanded = false;

    const wrap = document.createElement('aside');
    wrap.id = 'thMusicPlayer';
    wrap.className = 'th-music no-print';
    wrap.setAttribute('aria-label', 'Pemutar Musik ThriftHub');
    wrap.innerHTML = `
      <div class="th-music-panel" id="thMusicPanel">
        <div class="th-music-panel-head">
          <div>
            <div class="th-music-panel-title" id="thMusicPanelTitle"></div>
            <div class="th-music-panel-sub" id="thMusicPanelSub"></div>
          </div>
          <a class="th-music-yt-link" id="thMusicYtLink" target="_blank" rel="noopener noreferrer" title="Buka di YouTube">YouTube &nearr;</a>
        </div>

        <div class="th-music-frame-wrap">
          <div id="thMusicYtSlot"></div>
        </div>

        <div class="th-music-error" id="thMusicError" hidden></div>

        <div class="th-music-vol-row">
          <button type="button" class="th-music-icon-btn" id="thMusicMuteBtn" title="Mute / Unmute">🔊</button>
          <input type="range" class="th-music-vol" id="thMusicVol" min="0" max="100" value="${volume}" aria-label="Volume musik" />
          <span class="mono" id="thMusicVolPct" style="font-size:10.5px;min-width:30px;text-align:right;color:var(--ink-muted)">${volume}%</span>
        </div>

        <form class="th-music-swap-form" id="thMusicSwapForm">
          <input type="text" class="th-music-swap-input" id="thMusicSwapInput" placeholder="Ganti link / ID YouTube..." aria-label="Link YouTube lagu baru" />
          <button type="submit" class="btn btn-primary btn-sm" style="padding:5px 10px">Ganti</button>
        </form>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <span class="muted-text" style="font-size:10.5px">Streaming resmi via YouTube</span>
          <button type="button" class="th-music-reset-btn" id="thMusicResetBtn">Reset ke 2112</button>
        </div>
      </div>

      <div class="th-music-pill" id="thMusicPill">
        <button type="button" class="th-music-disc" id="thMusicExpandBtn" title="Tampilkan / sembunyikan video &amp; ganti lagu">
          <span class="th-music-vinyl" aria-hidden="true"></span>
        </button>

        <div class="th-music-info" id="thMusicInfoBtn" role="button" tabindex="0" title="Klik untuk buka panel musik">
          <div class="th-music-title-row">
            <span class="th-music-eq" aria-hidden="true"><i></i><i></i><i></i></span>
            <span class="th-music-title" id="thMusicTitle"></span>
          </div>
          <span class="th-music-artist" id="thMusicArtist"></span>
        </div>

        <button type="button" class="th-music-play-btn" id="thMusicPlayBtn" aria-label="Putar lagu" title="Putar / Jeda">
          &#9654;
        </button>
        <button type="button" class="th-music-min-btn" id="thMusicMinBtn" aria-label="Kecilkan pemutar" title="Kecilkan">
          &minus;
        </button>
      </div>

      <button type="button" class="th-music-fab" id="thMusicFab" title="Buka Pemutar Musik (2112 - Reality Club)" aria-label="Buka pemutar musik">
        <span class="th-music-vinyl sm" aria-hidden="true"></span>
      </button>
    `;
    document.body.appendChild(wrap);

    const titleEl = wrap.querySelector('#thMusicTitle');
    const artistEl = wrap.querySelector('#thMusicArtist');
    const panelTitleEl = wrap.querySelector('#thMusicPanelTitle');
    const panelSubEl = wrap.querySelector('#thMusicPanelSub');
    const ytLinkEl = wrap.querySelector('#thMusicYtLink');
    const playBtn = wrap.querySelector('#thMusicPlayBtn');
    const muteBtn = wrap.querySelector('#thMusicMuteBtn');
    const volSlider = wrap.querySelector('#thMusicVol');
    const volPct = wrap.querySelector('#thMusicVolPct');
    const errorEl = wrap.querySelector('#thMusicError');
    const swapForm = wrap.querySelector('#thMusicSwapForm');
    const swapInput = wrap.querySelector('#thMusicSwapInput');

    function syncTrackMeta() {
      titleEl.textContent = currentTrack.title;
      artistEl.textContent = currentTrack.artist;
      panelTitleEl.textContent = currentTrack.title;
      panelSubEl.textContent = currentTrack.artist;
      ytLinkEl.href = `https://www.youtube.com/watch?v=${encodeURIComponent(currentTrack.videoId)}`;
    }

    function setPlayingState(playing) {
      isPlaying = playing;
      wrap.classList.toggle('is-playing', playing);
      playBtn.innerHTML = playing ? '&#10074;&#10074;' : '&#9654;';
      playBtn.setAttribute('aria-label', playing ? 'Jeda lagu' : 'Putar lagu');
    }

    function showError(msg) {
      if (!msg) {
        errorEl.hidden = true;
        errorEl.textContent = '';
        return;
      }
      errorEl.hidden = false;
      errorEl.textContent = msg;
    }

    async function fetchOEmbedMeta(videoId) {
      try {
        const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`);
        if (!res.ok) return null;
        const data = await res.json();
        return {
          title: String(data.title || 'Custom Track').replace(/\s*\(Official.*?\)\s*/i, '').trim(),
          artist: String(data.author_name || 'YouTube').trim()
        };
      } catch (_err) {
        return null;
      }
    }

    async function ensurePlayer(autoPlay) {
      if (player) {
        if (autoPlay && playerReady) {
          player.playVideo();
        }
        return;
      }
      if (autoPlay) pendingPlay = true;
      const YT = await loadYtApi();
      if (player) return;

      player = new YT.Player('thMusicYtSlot', {
        width: '264',
        height: '148',
        videoId: currentTrack.videoId,
        playerVars: {
          autoplay: pendingPlay ? 1 : 0,
          controls: 1,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          loop: 1,
          playlist: currentTrack.videoId,
          origin: global.location.origin
        },
        events: {
          onReady: (ev) => {
            playerReady = true;
            try {
              ev.target.setVolume(volume);
              if (isMuted) ev.target.mute();
              const data = ev.target.getVideoData ? ev.target.getVideoData() : null;
              if (data && data.title && currentTrack.videoId !== DEFAULT_TRACK.videoId) {
                currentTrack.title = data.title;
                if (data.author) currentTrack.artist = data.author;
                saveTrack(currentTrack);
                syncTrackMeta();
              }
              if (pendingPlay) {
                pendingPlay = false;
                ev.target.playVideo();
              }
            } catch (_err) {}
          },
          onStateChange: (ev) => {
            if (!global.YT || !global.YT.PlayerState) return;
            const st = ev.data;
            if (st === global.YT.PlayerState.PLAYING) {
              showError('');
              setPlayingState(true);
            } else if (st === global.YT.PlayerState.PAUSED || st === global.YT.PlayerState.ENDED) {
              setPlayingState(false);
            }
          },
          onError: (ev) => {
            setPlayingState(false);
            const code = Number(ev.data);
            if (code === 101 || code === 150) {
              showError('Pemilik video membatasi putar di luar YouTube. Klik "YouTube ↗" di atas.');
            } else {
              showError('Gagal memuat lagu dari YouTube. Coba cek koneksi atau link lainnya.');
            }
          }
        }
      });
    }

    async function switchTrack(videoId, presetMeta) {
      if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        showError('Link atau ID YouTube tidak valid.');
        return;
      }
      showError('');
      const meta = presetMeta || (await fetchOEmbedMeta(videoId)) || { title: 'Custom Track', artist: 'YouTube' };
      currentTrack = { videoId, title: meta.title, artist: meta.artist };
      saveTrack(currentTrack);
      syncTrackMeta();

      if (player && playerReady) {
        try {
          player.loadVideoById({ videoId, startSeconds: 0 });
          player.setLoop(true);
          setPlayingState(true);
        } catch (_err) {
          showError('Gagal mengganti video. Muat ulang halaman lalu coba lagi.');
        }
      } else {
        await ensurePlayer(true);
      }
    }

    function toggleExpand(force) {
      expanded = typeof force === 'boolean' ? force : !expanded;
      wrap.classList.toggle('is-expanded', expanded);
      if (expanded) ensurePlayer(false);
    }

    function toggleMinimize(force) {
      minimized = typeof force === 'boolean' ? force : !minimized;
      wrap.classList.toggle('is-minimized', minimized);
      if (minimized) toggleExpand(false);
    }

    playBtn.addEventListener('click', () => {
      if (!player || !playerReady) {
        showError('');
        ensurePlayer(true);
        return;
      }
      if (isPlaying) {
        player.pauseVideo();
      } else {
        player.playVideo();
      }
    });

    wrap.querySelector('#thMusicExpandBtn').addEventListener('click', () => toggleExpand());
    wrap.querySelector('#thMusicInfoBtn').addEventListener('click', () => toggleExpand());
    wrap.querySelector('#thMusicInfoBtn').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleExpand();
      }
    });
    wrap.querySelector('#thMusicMinBtn').addEventListener('click', () => toggleMinimize(true));
    wrap.querySelector('#thMusicFab').addEventListener('click', () => toggleMinimize(false));

    muteBtn.addEventListener('click', () => {
      isMuted = !isMuted;
      muteBtn.textContent = isMuted ? '🔇' : '🔊';
      if (player && playerReady) {
        if (isMuted) player.mute();
        else player.unMute();
      }
    });

    volSlider.addEventListener('input', () => {
      volume = Number(volSlider.value);
      volPct.textContent = `${volume}%`;
      if (volume > 0 && isMuted) {
        isMuted = false;
        muteBtn.textContent = '🔊';
        if (player && playerReady) player.unMute();
      }
      if (player && playerReady) player.setVolume(volume);
    });

    swapForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = extractYouTubeId(swapInput.value);
      if (!id) {
        showError('Tempel link YouTube yang valid (contoh: youtube.com/watch?v=...).');
        return;
      }
      swapInput.value = '';
      await switchTrack(id);
    });

    wrap.querySelector('#thMusicResetBtn').addEventListener('click', () => {
      switchTrack(DEFAULT_TRACK.videoId, DEFAULT_TRACK);
    });

    syncTrackMeta();
    // Siapkan iframe YouTube di background ringan agar saat klik Play langsung bunyi
    ensurePlayer(false);
  }

  global.ThriftHubMusic = {
    DEFAULT_TRACK,
    mountMusicPlayer,
    extractYouTubeId
  };

  document.addEventListener('DOMContentLoaded', mountMusicPlayer);
})(window);
