// popup.js
//
// Reads and writes the one settings object in chrome.storage.local. Keeps a
// single in-memory copy (currentSettings) and serializes writes through
// saveQueue, so two quick changes in a row (flipping a switch right before
// picking a value, say) can never race each other and silently drop one.
//
// Defaults, the option lists and normalize() come from shared-constants.js,
// loaded before this file, see popup.html.

const Shared = LetaAllInOneShared;

const FEATURES = ['quality', 'speed', 'ultrawide', 'continuePlaying'];

const $ = (id) => document.getElementById(id);

const tabs = Array.from(document.querySelectorAll('.tab'));
const panels = Array.from(document.querySelectorAll('.panel'));
const status = $('status');

const qualitySelect = $('quality-preferred');
const speedSelect = $('speed-rate');
const modeSelect = $('ultrawide-mode');
const alignmentField = $('ultrawide-alignment-field');
const alignmentSelect = $('ultrawide-alignment');
const zoomRange = $('ultrawide-zoom');
const zoomValue = $('ultrawide-zoom-value');
const stretchToggle = $('ultrawide-stretch');
const shortsToggle = $('ultrawide-shorts');

let statusTimer = null;
let currentSettings = Shared.normalize(null);
let saveQueue = Promise.resolve();

function fillSelect(select, items) {
  for (const item of items) {
    const option = document.createElement('option');
    option.value = String(item.value);
    option.textContent = item.label;
    select.appendChild(option);
  }
}

function showSaved() {
  status.classList.add('visible');
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => status.classList.remove('visible'), 1500);
}

// Alignment only does anything in a fixed-ratio mode, so it stays hidden
// the rest of the time instead of sitting there looking like it should do
// something.
function updateAlignmentVisibility() {
  alignmentField.classList.toggle('hidden', modeSelect.value === 'auto');
}

function render(s) {
  for (const feature of FEATURES) {
    const enabled = s[feature].enabled;
    $(`${feature}-enabled`).checked = enabled;
    $(`tab-${feature}`).classList.toggle('is-on', enabled);
    // A feature that is off has nothing to configure yet, the greyed-out
    // controls say so. Not every feature has controls (continuePlaying).
    const controls = $(`${feature}-controls`);
    if (controls) controls.disabled = !enabled;
  }

  qualitySelect.value = s.quality.preferred;
  speedSelect.value = String(s.speed.rate);

  modeSelect.value = s.ultrawide.mode;
  alignmentSelect.value = s.ultrawide.alignment;
  zoomRange.value = s.ultrawide.zoom;
  zoomValue.textContent = `${s.ultrawide.zoom}%`;
  stretchToggle.checked = s.ultrawide.stretch;
  shortsToggle.checked = s.ultrawide.disableOnShorts;
  updateAlignmentVisibility();
}

function update(feature, patch) {
  currentSettings = { ...currentSettings, [feature]: { ...currentSettings[feature], ...patch } };
  const next = currentSettings;
  render(next);
  saveQueue = saveQueue
    .then(() => chrome.storage.local.set({ [Shared.STORAGE_KEY]: next }))
    .then(showSaved, () => {}); // a failed write must not break the queue for the writes after it
  return saveQueue;
}

// ---- Tabs ------------------------------------------------------------------

function selectTab(feature, moveFocus) {
  for (const tab of tabs) {
    const selected = tab.dataset.feature === feature;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && moveFocus) tab.focus();
  }
  for (const panel of panels) {
    panel.hidden = panel.dataset.feature !== feature;
  }
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectTab(tab.dataset.feature, false));
  tab.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    selectTab(tabs[(index + step + tabs.length) % tabs.length].dataset.feature, true);
  });
});

// ---- Setup -----------------------------------------------------------------

fillSelect(qualitySelect, Shared.QUALITIES);
fillSelect(speedSelect, Shared.SPEEDS);
fillSelect(modeSelect, Shared.FIXED_MODES);
fillSelect(alignmentSelect, Shared.ALIGNMENTS);

zoomRange.min = Shared.ZOOM.min;
zoomRange.max = Shared.ZOOM.max;
zoomRange.step = Shared.ZOOM.step;

selectTab(FEATURES[0], false);

chrome.storage.local.get({ [Shared.STORAGE_KEY]: null }).then((data) => {
  currentSettings = Shared.normalize(data[Shared.STORAGE_KEY]);
  render(currentSettings);
});

for (const feature of FEATURES) {
  $(`${feature}-enabled`).addEventListener('change', (e) => update(feature, { enabled: e.target.checked }));
}

qualitySelect.addEventListener('change', () => update('quality', { preferred: qualitySelect.value }));
speedSelect.addEventListener('change', () => update('speed', { rate: Number(speedSelect.value) }));
modeSelect.addEventListener('change', () => update('ultrawide', { mode: modeSelect.value }));
alignmentSelect.addEventListener('change', () => update('ultrawide', { alignment: alignmentSelect.value }));
stretchToggle.addEventListener('change', () => update('ultrawide', { stretch: stretchToggle.checked }));
shortsToggle.addEventListener('change', () => update('ultrawide', { disableOnShorts: shortsToggle.checked }));

// The slider needs both listeners: `input` only updates the label while
// dragging, `change` saves once on release, so storage is not written on
// every pixel of the drag.
zoomRange.addEventListener('input', () => {
  zoomValue.textContent = `${zoomRange.value}%`;
});
zoomRange.addEventListener('change', () => update('ultrawide', { zoom: Number(zoomRange.value) }));
