// shared-constants.js
//
// One definition of the settings shape, the option lists and the event
// names, loaded first in every context that needs them: the content scripts
// (see manifest.json), the popup (popup.html) and the background event page
// (background.scripts in manifest.json). Plain script, no module system in
// any of those contexts, so this defines one global object instead of
// several loose globals.
//
// Everything read from storage goes through normalize(). A corrupted or
// older settings object can therefore never put an unexpected value into
// the rest of the code, and a missing key simply falls back to its default.

const LetaAllInOneShared = {
  // The single storage key, in chrome.storage.local. All four features keep
  // their settings together inside the one object stored under it.
  STORAGE_KEY: 'letaAllInOne',

  // Names of the two CustomEvents that carry settings from the isolated
  // content script to the MAIN world script on YouTube and back. The page
  // can see events on document, so they only ever carry the settings below.
  APPLY_EVENT: 'leta-aio-apply',
  READY_EVENT: 'leta-aio-ready',

  // Every feature starts switched off: nothing runs until you turn it on.
  DEFAULTS: {
    quality: { enabled: false, preferred: 'highest' },
    speed: { enabled: false, rate: 1.5 },
    ultrawide: {
      enabled: false,
      mode: 'auto',           // 'auto' or one of FIXED_MODES[].value
      alignment: 'center',    // one of ALIGNMENTS[].value
      zoom: 100,              // percent, 100 = no extra zoom on top of the crop
      stretch: false,
      disableOnShorts: false  // skip youtube.com/shorts/... entirely
    },
    continuePlaying: { enabled: false }
  },

  // YouTube's own quality ids, in the order the popup offers them.
  QUALITIES: [
    { value: 'highest', label: 'Highest available' },
    { value: 'hd2160', label: '2160p (4K)' },
    { value: 'hd1440', label: '1440p' },
    { value: 'hd1080', label: '1080p' },
    { value: 'hd720', label: '720p' },
    { value: 'large', label: '480p' },
    { value: 'medium', label: '360p' },
    { value: 'small', label: '240p' },
    { value: 'tiny', label: '144p' }
  ],

  // Every id the player can report, best to worst. When the exact quality
  // is not offered for a video, the script walks down this list to the
  // next tier that is.
  QUALITY_RANK: ['highres', 'hd2160', 'hd1440', 'hd1080', 'hd720', 'large', 'medium', 'small', 'tiny'],

  SPEEDS: [
    { value: 0.25, label: '0.25x' },
    { value: 0.5, label: '0.5x' },
    { value: 0.75, label: '0.75x' },
    { value: 1, label: '1x (normal)' },
    { value: 1.25, label: '1.25x' },
    { value: 1.5, label: '1.5x' },
    { value: 1.75, label: '1.75x' },
    { value: 2, label: '2x' },
    { value: 2.5, label: '2.5x' },
    { value: 3, label: '3x' },
    { value: 4, label: '4x' }
  ],

  // Fixed-ratio crop modes, narrowest to widest. `ratio` is width divided
  // by height. Add or remove entries here only, both the popup dropdown and
  // the crop math read from this one list.
  FIXED_MODES: [
    { value: '4:3', ratio: 4 / 3, label: 'Force 4:3' },
    { value: '16:10', ratio: 16 / 10, label: 'Force 16:10' },
    { value: '16:9', ratio: 16 / 9, label: 'Force 16:9' },
    { value: '2:1', ratio: 2 / 1, label: 'Force 2:1 (streaming widescreen)' },
    { value: '21:9', ratio: 21 / 9, label: 'Force 21:9' },
    { value: '2.39:1', ratio: 2.39, label: 'Force 2.39:1 (Cinemascope)' }
  ],

  // How the trimmed fraction is split between the two edges being cropped
  // in a fixed-ratio mode: evenly, or entirely on one edge so the opposite
  // edge stays untouched (a logo, a picture-in-picture box, subtitles).
  ALIGNMENTS: [
    { value: 'center', label: 'Center (default)' },
    { value: 'start', label: 'Keep top / left edge' },
    { value: 'end', label: 'Keep bottom / right edge' }
  ],

  ZOOM: { min: 80, max: 160, step: 5 },

  // Turns whatever was read from storage (or received over the event
  // bridge) into a complete, valid settings object. Unknown keys are
  // dropped, wrong types and out-of-range values fall back to the default.
  normalize(raw) {
    const S = LetaAllInOneShared;
    const d = S.DEFAULTS;
    const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
    const bool = (v, fallback) => (typeof v === 'boolean' ? v : fallback);
    const oneOf = (list, v, fallback) => (list.some((item) => item.value === v) ? v : fallback);

    const src = isObject(raw) ? raw : {};
    const q = isObject(src.quality) ? src.quality : {};
    const s = isObject(src.speed) ? src.speed : {};
    const u = isObject(src.ultrawide) ? src.ultrawide : {};
    const c = isObject(src.continuePlaying) ? src.continuePlaying : {};

    // A stored speed that is not one of the presets snaps to the nearest one.
    const rate = Number(s.rate);
    const nearestSpeed = Number.isFinite(rate)
      ? S.SPEEDS.reduce((best, item) => (Math.abs(item.value - rate) < Math.abs(best.value - rate) ? item : best)).value
      : d.speed.rate;

    const zoom = Number(u.zoom);
    const snappedZoom = Number.isFinite(zoom)
      ? Math.min(S.ZOOM.max, Math.max(S.ZOOM.min, Math.round(zoom / S.ZOOM.step) * S.ZOOM.step))
      : d.ultrawide.zoom;

    return {
      quality: {
        enabled: bool(q.enabled, d.quality.enabled),
        preferred: oneOf(S.QUALITIES, q.preferred, d.quality.preferred)
      },
      speed: {
        enabled: bool(s.enabled, d.speed.enabled),
        rate: nearestSpeed
      },
      ultrawide: {
        enabled: bool(u.enabled, d.ultrawide.enabled),
        mode: u.mode === 'auto' ? 'auto' : oneOf(S.FIXED_MODES, u.mode, d.ultrawide.mode),
        alignment: oneOf(S.ALIGNMENTS, u.alignment, d.ultrawide.alignment),
        zoom: snappedZoom,
        stretch: bool(u.stretch, d.ultrawide.stretch),
        disableOnShorts: bool(u.disableOnShorts, d.ultrawide.disableOnShorts)
      },
      continuePlaying: {
        enabled: bool(c.enabled, d.continuePlaying.enabled)
      }
    };
  },

  // The toolbar icon is in color while at least one feature is on.
  isAnyEnabled(settings) {
    return settings.quality.enabled || settings.speed.enabled ||
      settings.ultrawide.enabled || settings.continuePlaying.enabled;
  }
};
