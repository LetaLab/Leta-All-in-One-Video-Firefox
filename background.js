// background.js
//
// Event page (a non-persistent background script) with two small jobs and
// nothing else: no alarms, no network calls, no tab monitoring.
//
//   1. Keep the toolbar icon in sync with the settings: in color while at
//      least one feature is switched on, monochrome while all four are off.
//   2. Once, when this addon replaces Leta Go UltraWide or Leta Change
//      YouTube Quality in a store listing, carry that addon's saved
//      settings over so nobody has to set things up again.
//
// Settings live in chrome.storage.local, not sync: they are meant to be per
// machine, and nothing here ever leaves the device either way.

// shared-constants.js is listed before this file under background.scripts in
// manifest.json, so LetaAllInOneShared already exists here. An event page
// has no importScripts.

const Shared = LetaAllInOneShared;

const ICONS_ON = {
  16: 'icons/LetaAllInOneVideo-16.png',
  32: 'icons/LetaAllInOneVideo-32.png',
  48: 'icons/LetaAllInOneVideo-48.png',
  128: 'icons/LetaAllInOneVideo-128.png'
};

const ICONS_OFF = {
  16: 'icons/LetaAllInOneVideo-16-mono.png',
  32: 'icons/LetaAllInOneVideo-32-mono.png',
  48: 'icons/LetaAllInOneVideo-48-mono.png',
  128: 'icons/LetaAllInOneVideo-128-mono.png'
};

function setIcon(active) {
  chrome.action.setIcon({ path: active ? ICONS_ON : ICONS_OFF });
}

async function refreshIcon() {
  const data = await chrome.storage.local.get({ [Shared.STORAGE_KEY]: null });
  setIcon(Shared.isAnyEnabled(Shared.normalize(data[Shared.STORAGE_KEY])));
}

// Storage layouts of the two older addons, read here and nowhere else.
//   Leta Change YouTube Quality (1.x): `preferredQuality` and `enabled`
//   Leta Go UltraWide (0.x):           one `letaGoSettings` object
const LEGACY_KEYS = ['preferredQuality', 'enabled', 'letaGoSettings'];

// Builds the new settings from an older addon's stored values. Which older
// addon this is follows from the version the browser updated from, since
// both of them started enabled and a user who never opened the popup has no
// stored values at all, only the old defaults.
function migrateLegacy(legacy, previousVersion) {
  const settings = Shared.normalize(null);

  if (/^1\./.test(previousVersion)) {
    settings.quality.enabled = legacy.enabled !== false;
    settings.quality.preferred = legacy.preferredQuality;
  } else if (/^0\./.test(previousVersion)) {
    const old = legacy.letaGoSettings || {};
    // 'off' used to be a crop mode of its own, now it is just the switch.
    settings.ultrawide = { ...old, enabled: old.enabled !== false && old.mode !== 'off', mode: old.mode === 'off' ? 'auto' : old.mode };
  } else {
    return null;
  }
  return Shared.normalize(settings);
}

async function carryOverOlderSettings(previousVersion) {
  const existing = await chrome.storage.local.get({ [Shared.STORAGE_KEY]: null });
  if (existing[Shared.STORAGE_KEY]) return; // never overwrite settings this version already has

  const legacy = await chrome.storage.local.get({ preferredQuality: null, enabled: null, letaGoSettings: null });
  const migrated = migrateLegacy(legacy, previousVersion);
  if (!migrated) return;

  await chrome.storage.local.set({ [Shared.STORAGE_KEY]: migrated });
  await chrome.storage.local.remove(LEGACY_KEYS);
}

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'update' && details.previousVersion) {
    await carryOverOlderSettings(details.previousVersion);
  }
  await refreshIcon();
});

chrome.runtime.onStartup.addListener(refreshIcon);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[Shared.STORAGE_KEY]) {
    setIcon(Shared.isAnyEnabled(Shared.normalize(changes[Shared.STORAGE_KEY].newValue)));
  }
});
