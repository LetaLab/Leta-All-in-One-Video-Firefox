// content-youtube-main.js
//
// MAIN-world half of the YouTube features, injected on www.youtube.com and
// music.youtube.com (see manifest.json, "world": "MAIN"). It runs inside the
// page's own JavaScript context, the only place the methods YouTube attaches
// to its player element are visible.
//
// It has no access to chrome.storage or any other extension API (MAIN-world
// scripts cannot use chrome.*). It only reacts to the CustomEvent sent by
// content-youtube.js, which holds the stored settings, and does three
// things, each only while its own switch is on:
//
//   quality          sets the preferred video quality on youtube.com
//   speed            sets the default playback speed on youtube.com, not on Shorts
//   continuePlaying  closes the "Continue watching?" prompt on youtube.com and
//                    music.youtube.com and resumes playback, but only after you
//                    have not touched the page for a few seconds
//
// Everything here is wrapped up in one function, so nothing ends up in the
// page's scope.

(function () {
  'use strict';

  // The event names must match APPLY_EVENT and READY_EVENT in
  // shared-constants.js. A MAIN-world script cannot see constants declared
  // by another content script file, so it cannot load that file the way the
  // isolated-world scripts do.
  const APPLY_EVENT = 'leta-aio-apply';
  const READY_EVENT = 'leta-aio-ready';
  const isMusic = location.hostname === 'music.youtube.com';

  const RETRY_MS = 400;
  const RETRY_TRIES = 20;        // roughly 8 seconds
  const SEEK_REAPPLY_MS = 300;
  const RESIZE_REAPPLY_MS = 500;
  const RESUME_RECHECK_MS = 500;
  const IDLE_MS = 5000;          // no click or key press for this long counts as "you are away"
  const SPEED_TOLERANCE = 0.001;
  const SPEED_ENFORCE_MS = 2000; // a speed reset by the page this soon after we set it is put back

  let qualityRank = []; // best to worst, sent along with the settings from shared-constants.js
  let config = null;             // last settings received, null until the first message

  function getPlayer() {
    return document.getElementById('movie_player');
  }

  function getVideo(player) {
    return player ? player.querySelector('video') : null;
  }

  // ---- Retry runner -------------------------------------------------------
  //
  // The player's API is not always ready the instant the page reports a new
  // video. A task runs at once and, while it keeps returning false, again
  // every RETRY_MS for up to RETRY_TRIES attempts. Starting a task again
  // replaces the one already running under the same name.

  const running = new Map();

  function stop(name) {
    clearInterval(running.get(name));
    running.delete(name);
  }

  function start(name, task) {
    stop(name);
    if (task()) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (task() || tries >= RETRY_TRIES) stop(name);
    }, RETRY_MS);
    running.set(name, timer);
  }

  // ---- Quality ------------------------------------------------------------

  function pickTarget(available, preferred) {
    if (!available || !available.length) return null;
    if (preferred === 'highest') return available[0];
    if (available.includes(preferred)) return preferred;

    // Not offered for this video: walk down to the next best tier that is.
    const rank = qualityRank;
    const idx = rank.indexOf(preferred);
    if (idx !== -1) {
      for (let i = idx; i < rank.length; i++) {
        if (available.includes(rank[i])) return rank[i];
      }
    }
    return available[0]; // nothing lower either, take the best the player reports
  }

  function applyQuality(preferred) {
    const player = getPlayer();
    if (!player || typeof player.getAvailableQualityLevels !== 'function') return false;

    const target = pickTarget(player.getAvailableQualityLevels(), preferred);
    if (!target) return false;

    try {
      if (typeof player.setPlaybackQualityRange === 'function') player.setPlaybackQualityRange(target, target);
      if (typeof player.setPlaybackQuality === 'function') player.setPlaybackQuality(target);
      return true;
    } catch (e) {
      return false;
    }
  }

  function qualityActive() {
    return !isMusic && !!config && config.quality.enabled;
  }

  function runQuality() {
    if (!qualityActive()) {
      stop('quality');
      return;
    }
    const preferred = config.quality.preferred;
    start('quality', () => applyQuality(preferred));
  }

  // ---- Speed --------------------------------------------------------------

  let lastSpeedKey = ''; // which video already got the default speed
  let speedEnforce = null; // { rate, until } while a reset by the page should still be undone

  function isShort() {
    return location.pathname.startsWith('/shorts/');
  }

  // Sets the default speed once per video. Running again for the same video
  // without `force` does nothing, so a speed you pick yourself from
  // YouTube's menu is left alone until the next video. `force` is for a
  // change made in the popup, which should show up on the video at once.
  function applySpeed(rate, force) {
    const player = getPlayer();
    const video = getVideo(player);
    if (!video || video.readyState < 1 || typeof player.setPlaybackRate !== 'function') return false;

    // Never touch an ad: the player owns its speed. The real video gets its
    // turn once the ad is over, which is a new load and runs this again.
    // Best effort, 'ad-showing' is a long-standing class on the player.
    if (player.classList.contains('ad-showing')) return false;

    const data = typeof player.getVideoData === 'function' ? player.getVideoData() : null;
    const key = (data && data.video_id) || `${location.pathname}${location.search}`;
    if (!force && key === lastSpeedKey) return true;

    try {
      player.setPlaybackRate(rate);
      // The player's own menu stops at 2x, so a faster setting may be
      // clamped. The element itself accepts it, set it there as a fallback.
      if (Math.abs(video.playbackRate - rate) > SPEED_TOLERANCE) video.playbackRate = rate;
    } catch (e) {
      return false;
    }
    lastSpeedKey = key;
    speedEnforce = { rate, until: Date.now() + SPEED_ENFORCE_MS };
    return true;
  }

  function runSpeed(force) {
    if (isMusic || !config || !config.speed.enabled || isShort()) {
      speedEnforce = null;
      stop('speed');
      return;
    }
    const rate = config.speed.rate;
    start('speed', () => applySpeed(rate, force));
  }

  // ---- Continue playing ---------------------------------------------------
  //
  // YouTube announces every popup it opens with a "yt-popup-opened" event on
  // document, whose detail is the popup's own element. The "Continue
  // watching?" prompt is one particular popup element, closing it is a click
  // on the popup container, and the video is paused underneath it, so it
  // needs resuming afterwards.
  //
  // The click only happens when nothing has been clicked or typed on the page
  // for IDLE_MS. If you are actually there, the prompt is left for you.

  const DIALOG = isMusic
    ? { node: 'YTMUSIC-YOU-THERE-RENDERER', container: 'ytmusic-popup-container' }
    : { node: 'YT-CONFIRM-DIALOG-RENDERER', container: 'ytd-popup-container' };

  let lastInput = Date.now();
  let listeningForInput = false;

  function noteInput(e) {
    if (e.isTrusted) lastInput = Date.now(); // a script on the page cannot fake "someone is here"
  }

  // The input listeners only exist while the feature is on.
  function listenForInput(on) {
    if (on === listeningForInput) return;
    listeningForInput = on;
    const method = on ? 'addEventListener' : 'removeEventListener';
    for (const type of ['pointerdown', 'keydown']) document[method](type, noteInput, true);
    if (on) lastInput = Date.now();
  }

  function resumePlayback() {
    const player = getPlayer();
    if (player && typeof player.playVideo === 'function') {
      player.playVideo();
      return;
    }
    const video = document.querySelector('video');
    if (video && video.paused) video.play().catch(() => {});
  }

  function onPopupOpened(e) {
    if (!config || !config.continuePlaying.enabled) return;
    if (!e.detail || e.detail.nodeName !== DIALOG.node) return;
    if (Date.now() - lastInput < IDLE_MS) return;

    const container = document.querySelector(DIALOG.container);
    if (!container) return;
    container.click();
    resumePlayback();

    // Once more shortly after, in case the player paused again while the
    // prompt was still closing.
    setTimeout(() => {
      if (!config || !config.continuePlaying.enabled) return; // switched off in the meantime
      const video = document.querySelector('video');
      if (video && video.paused) resumePlayback();
    }, RESUME_RECHECK_MS);
  }

  // ---- Triggers -----------------------------------------------------------

  const watchedForSeeks = new WeakSet();

  function watchSeeks(video) {
    if (watchedForSeeks.has(video)) return;
    watchedForSeeks.add(video);
    video.addEventListener('seeked', () => {
      if (qualityActive()) setTimeout(runQuality, SEEK_REAPPLY_MS);
    });
  }

  // YouTube is a single-page app: switching videos does not reload the
  // page, so a plain 'load' listener would miss every video after the first.
  document.addEventListener('yt-navigate-finish', () => {
    runQuality();
    runSpeed(false);
  });

  // Capture phase: 'loadedmetadata' does not bubble, this catches it for
  // whichever <video> element YouTube is using right now.
  document.addEventListener('loadedmetadata', (e) => {
    if (!e.target || e.target.tagName !== 'VIDEO') return;
    watchSeeks(e.target);
    runSpeed(false);
  }, true);

  // YouTube sometimes applies its own speed a moment after a video starts.
  // For a short window after the default speed was set, a different speed
  // is put straight back. After that, a speed you pick yourself stays put.
  // Capture phase: 'ratechange' does not bubble.
  document.addEventListener('ratechange', (e) => {
    if (!speedEnforce || Date.now() > speedEnforce.until) return;
    const video = e.target;
    if (!video || video.tagName !== 'VIDEO' || !video.closest('#movie_player')) return;
    if (Math.abs(video.playbackRate - speedEnforce.rate) > SPEED_TOLERANCE) video.playbackRate = speedEnforce.rate;
  }, true);

  // YouTube can raise the ceiling on selectable quality once the player is
  // displayed larger, so reapply when that changes in case the earlier
  // attempt was capped by player size rather than by the video's maximum.
  document.addEventListener('fullscreenchange', () => {
    if (qualityActive()) setTimeout(runQuality, SEEK_REAPPLY_MS);
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (!qualityActive()) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(runQuality, RESIZE_REAPPLY_MS);
  });

  document.addEventListener('yt-popup-opened', onPopupOpened);

  // ---- Settings from content-youtube.js -----------------------------------

  function clean(raw) {
    const src = raw !== null && typeof raw === 'object' ? raw : {};
    const obj = (v) => (v !== null && typeof v === 'object' ? v : {});
    const q = obj(src.quality);
    const s = obj(src.speed);
    const rate = Number(s.rate);
    return {
      qualityRank: Array.isArray(src.qualityRank) ? src.qualityRank.filter((id) => typeof id === 'string') : [],
      quality: { enabled: q.enabled === true, preferred: typeof q.preferred === 'string' ? q.preferred : 'highest' },
      speed: { enabled: s.enabled === true, rate: Number.isFinite(rate) ? Math.min(4, Math.max(0.25, rate)) : 1 },
      continuePlaying: { enabled: obj(src.continuePlaying).enabled === true }
    };
  }

  function onConfig(e) {
    if (typeof e.detail !== 'string') return;
    let payload;
    try {
      payload = JSON.parse(e.detail);
    } catch (err) {
      return;
    }

    // The event is on document, so the page can send one too. Whatever
    // arrives is rebuilt into plain, valid values first, the rest is dropped.
    const next = clean(payload);
    const prev = config;
    config = next;
    qualityRank = next.qualityRank;

    listenForInput(next.continuePlaying.enabled);

    const current = getVideo(getPlayer());
    if (current) watchSeeks(current);

    const changed = (key) => !prev || JSON.stringify(prev[key]) !== JSON.stringify(next[key]);
    if (changed('quality')) runQuality();
    if (changed('speed')) runSpeed(true);
  }

  document.addEventListener(APPLY_EVENT, onConfig);
  document.dispatchEvent(new CustomEvent(READY_EVENT));
})();
