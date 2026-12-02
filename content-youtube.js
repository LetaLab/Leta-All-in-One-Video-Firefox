// content-youtube.js
//
// Isolated-world half of the YouTube features (quality, speed, continue
// playing), injected on www.youtube.com and music.youtube.com.
//
// Content scripts run in an isolated JavaScript world by default: they can
// read and change the DOM, but they cannot see the methods YouTube's own
// scripts attach to the player element, and the page's scripts cannot see
// chrome.* APIs. So the work is split in two. This script is the only one
// that can read chrome.storage, and all it does is hand the settings over;
// content-youtube-main.js runs in the page's own (MAIN) world, where the
// player's methods are visible, and does the actual work.
//
// The two talk through a CustomEvent on document: events cross the world
// boundary even though direct property access does not. The payload is a
// JSON string because an object created in one world is not readable from
// the other. It carries only the quality, speed and continue-playing
// settings and the quality ranking list from shared-constants.js, nothing else
// from storage and nothing about the page or you.

(function () {
  'use strict';

  const Shared = LetaAllInOneShared;

  let settings = null; // stays null until the first storage read finishes
  let lastPayload = null;

  // `force` re-sends an unchanged payload, for a script that just loaded
  // and asked for it, see READY_EVENT below.
  function publish(force) {
    if (!settings) return;
    const payload = JSON.stringify({
      qualityRank: Shared.QUALITY_RANK,
      quality: settings.quality,
      speed: settings.speed,
      continuePlaying: settings.continuePlaying
    });
    if (payload === lastPayload && !force) return; // a change to another feature's setting, nothing to tell the page script
    lastPayload = payload;
    document.dispatchEvent(new CustomEvent(Shared.APPLY_EVENT, { detail: payload }));
  }

  // The two scripts load independently, so whichever one is second would
  // otherwise miss the other's first message. The MAIN script announces
  // itself, and the current settings go out again.
  document.addEventListener(Shared.READY_EVENT, () => publish(true));

  chrome.storage.local.get({ [Shared.STORAGE_KEY]: null }).then((data) => {
    settings = Shared.normalize(data[Shared.STORAGE_KEY]);
    publish(true);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[Shared.STORAGE_KEY]) return;
    settings = Shared.normalize(changes[Shared.STORAGE_KEY].newValue);
    publish(false);
  });
})();
