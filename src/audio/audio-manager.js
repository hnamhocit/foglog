import manifest from '../data/repositories/audio-assets.js';

const SETTINGS_KEY = 'foglog-audio-settings-v1';
const LEGACY_ENABLED_KEY = 'foglog-sound-enabled';
const DEFAULT_SETTINGS = Object.freeze({
  masterEnabled: true,
  masterVolume: 0.35,
  hoverEnabled: true,
  interactionEnabled: true,
  ambienceEnabled: false,
});
const MAX_CONCURRENT = 4;
const SAMPLE_RATE = 22050;

function normalizeSettings(value = {}) {
  const volume = Number(value.masterVolume);
  return {
    masterEnabled: value.masterEnabled !== false,
    masterVolume: Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : DEFAULT_SETTINGS.masterVolume,
    hoverEnabled: value.hoverEnabled !== false,
    interactionEnabled: value.interactionEnabled !== false,
    ambienceEnabled: value.ambienceEnabled === true,
  };
}

function readSettings() {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const stored = localStorage.getItem(SETTINGS_KEY);
    if (stored) return normalizeSettings(JSON.parse(stored));
    const legacy = localStorage.getItem(LEGACY_ENABLED_KEY);
    if (legacy === 'false') return { ...DEFAULT_SETTINGS, masterEnabled: false };
    return { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function createManager() {
  return {
    settings: readSettings(),
    context: null,
    masterBus: null,
    effectsBus: null,
    hoverBus: null,
    ambienceBus: null,
    ambienceSource: null,
    buffers: new Map(),
    lastVariant: new Map(),
    lastEventAt: new Map(),
    lastHoverAt: 0,
    activeSources: new Set(),
    activeHoverSources: new Set(),
    pendingEvents: [],
    unlockPromise: null,
    dragging: false,
    preloadScheduled: false,
    persistTimer: 0,
    cleanupDelegation: null,
  };
}

function getManager() {
  if (typeof window === 'undefined') return null;
  if (!window.__foglogAudioManager) window.__foglogAudioManager = createManager();
  return window.__foglogAudioManager;
}

function makeContext(state) {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return null;
  try {
    const context = new Context();
    const masterBus = context.createGain();
    const effectsBus = context.createGain();
    const hoverBus = context.createGain();
    const ambienceBus = context.createGain();
    masterBus.gain.value = 0;
    effectsBus.gain.value = 1;
    hoverBus.gain.value = 1;
    ambienceBus.gain.value = 0;
    effectsBus.connect(masterBus);
    hoverBus.connect(masterBus);
    ambienceBus.connect(masterBus);
    masterBus.connect(context.destination);
    state.buffers.clear();
    state.lastVariant.clear();
    state.lastEventAt.clear();
    state.activeSources.clear();
    state.activeHoverSources.clear();
    state.ambienceSource = null;
    state.preloadScheduled = false;
    state.context = context;
    state.masterBus = masterBus;
    state.effectsBus = effectsBus;
    state.hoverBus = hoverBus;
    state.ambienceBus = ambienceBus;
    applySettings(state);
    return context;
  } catch {
    return null;
  }
}

function applySettings(state) {
  if (!state?.context || state.context.state === 'closed') return;
  const now = state.context.currentTime;
  const target = state.settings.masterEnabled ? state.settings.masterVolume : 0;
  state.masterBus.gain.cancelScheduledValues(now);
  state.masterBus.gain.setTargetAtTime(target, now, 0.025);
  state.hoverBus.gain.cancelScheduledValues(now);
  state.hoverBus.gain.setTargetAtTime(state.settings.hoverEnabled ? 1 : 0, now, 0.025);
  state.effectsBus.gain.cancelScheduledValues(now);
  state.effectsBus.gain.setTargetAtTime(state.settings.interactionEnabled ? 1 : 0, now, 0.025);
  if (!state.settings.ambienceEnabled) stopAmbience(state);
  else if (state.context.state === 'running') startAmbience(state);
}

function persistSettings(state) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
    localStorage.setItem(LEGACY_ENABLED_KEY, String(state.settings.masterEnabled));
  } catch { /* Storage may be unavailable; sound remains usable for this page. */ }
}

export function getFoglogAudioSettings() {
  return { ...(getManager()?.settings || DEFAULT_SETTINGS) };
}

export function updateFoglogAudioSettings(patch) {
  const state = getManager();
  if (!state) return { ...DEFAULT_SETTINGS, ...patch };
  state.settings = normalizeSettings({ ...state.settings, ...patch });
  if (Object.keys(patch).length === 1 && Object.hasOwn(patch, 'masterVolume')) {
    window.clearTimeout(state.persistTimer);
    state.persistTimer = window.setTimeout(() => { state.persistTimer = 0; persistSettings(state); }, 120);
  } else {
    window.clearTimeout(state.persistTimer);
    state.persistTimer = 0;
    persistSettings(state);
  }
  applySettings(state);
  return { ...state.settings };
}

function seedFor(name, variant) {
  let seed = 2166136261 ^ (variant * 0x9e3779b9);
  for (let index = 0; index < name.length; index += 1) seed = Math.imul(seed ^ name.charCodeAt(index), 16777619);
  return seed >>> 0 || 1;
}

function randomFrom(seedValue) {
  let seed = seedValue >>> 0;
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
}

function makeEventBuffer(context, name, profile, variant) {
  const duration = profile.duration;
  const length = Math.max(1, Math.ceil(SAMPLE_RATE * duration));
  const buffer = context.createBuffer(1, length, SAMPLE_RATE);
  const output = buffer.getChannelData(0);
  const random = randomFrom(seedFor(name, variant));
  const sampleStep = 1 / SAMPLE_RATE;
  const noise = profile.noise;
  const lowPassCoefficient = 1 - Math.exp((-2 * Math.PI * noise.lowpass) / SAMPLE_RATE);
  const highPassCoefficient = 1 - Math.exp((-2 * Math.PI * noise.highpass) / SAMPLE_RATE);
  const resonances = profile.resonances.map(([frequency, level, decay]) => ({ frequency, level, decay, phase: random() * Math.PI * 2 }));
  const bodyPhase = random() * Math.PI * 2;
  const secondImpactAt = profile.secondImpactAt || null;
  let lowPassState = 0;
  let highPassState = 0;
  let peak = 0;

  for (let index = 0; index < length; index += 1) {
    const time = index * sampleStep;
    const white = random() * 2 - 1;
    lowPassState += lowPassCoefficient * (white - lowPassState);
    highPassState += highPassCoefficient * (white - highPassState);
    const filteredNoise = lowPassState - highPassState;
    const attack = Math.max(0.001, noise.attack);
    const decay = Math.max(0.012, noise.decay);
    const impactEnvelope = Math.exp(-time / decay);
    const attackEnvelope = 1 - Math.exp(-time / attack);
    const noiseEnvelope = noise.shape === 'reverse'
      ? Math.pow(Math.min(1, time / duration), 1.6) * Math.exp(-Math.max(0, time - duration * 0.72) / Math.max(0.025, duration * 0.68))
      : noise.shape === 'scrape'
        ? attackEnvelope * Math.exp(-time / decay) * (0.72 + 0.28 * Math.sin((time / duration) * Math.PI * 5 + variant))
        : attackEnvelope * impactEnvelope;
    let sample = filteredNoise * noise.level * noiseEnvelope;

    const secondaryTime = secondImpactAt == null ? -1 : time - secondImpactAt;
    if (secondImpactAt != null && secondaryTime >= 0) {
      const secondEnvelope = (1 - Math.exp(-secondaryTime / 0.002)) * Math.exp(-secondaryTime / Math.max(0.025, decay * 0.74));
      sample += filteredNoise * noise.level * 0.62 * secondEnvelope;
    }

    if (profile.body) {
      const body = profile.body;
      sample += Math.sin(2 * Math.PI * body.frequency * time + bodyPhase) * body.level * Math.exp(-time / Math.max(0.02, body.decay));
      if (secondImpactAt != null && secondaryTime >= 0) sample += Math.sin(2 * Math.PI * (body.frequency * 1.16) * secondaryTime + bodyPhase) * body.level * 0.43 * Math.exp(-secondaryTime / Math.max(0.02, body.decay * 0.72));
    }

    for (const tone of resonances) {
      sample += Math.sin(2 * Math.PI * tone.frequency * time + tone.phase) * tone.level * Math.exp(-time / Math.max(0.018, tone.decay));
      if (secondImpactAt != null && secondaryTime >= 0) sample += Math.sin(2 * Math.PI * tone.frequency * secondaryTime + tone.phase + 0.4) * tone.level * 0.45 * Math.exp(-secondaryTime / Math.max(0.018, tone.decay * 0.8));
    }

    output[index] = sample;
    peak = Math.max(peak, Math.abs(sample));
  }

  const scale = peak > 0.92 ? 0.92 / peak : 1;
  for (let index = 0; index < length; index += 1) output[index] *= scale;
  return buffer;
}

function buffersFor(state, eventName) {
  if (state.buffers.has(eventName)) return state.buffers.get(eventName);
  const profile = manifest.events[eventName];
  if (!profile || !state.context) return null;
  const variations = [makeEventBuffer(state.context, eventName, profile, 0), makeEventBuffer(state.context, eventName, profile, 1)];
  state.buffers.set(eventName, variations);
  return variations;
}

function scheduleEssentialPreload(state) {
  if (state.preloadScheduled || !state.context) return;
  state.preloadScheduled = true;
  const preload = () => {
    if (!state.context || state.context.state === 'closed') return;
    ['ui.hover', 'ui.click', 'ui.confirm', 'ui.back', 'ui.toggle', 'ui.tab', 'modal.open', 'modal.close', 'killer.hover', 'killer.select', 'perk.hover', 'perk.select'].forEach((eventName) => buffersFor(state, eventName));
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(preload, { timeout: 1200 });
  else window.setTimeout(preload, 200);
}

function stopVoice(state, voice, fadeSeconds = 0.018) {
  if (!voice || voice.stopped) return;
  voice.stopped = true;
  try {
    const now = state.context.currentTime;
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(0, now, Math.max(0.004, fadeSeconds / 4));
    voice.source.stop(now + fadeSeconds);
  } catch { /* A source may already have completed. */ }
}

function stopHoverVoices(state) {
  for (const voice of state.activeHoverSources) stopVoice(state, voice, 0.012);
}

function startAmbience(state) {
  if (!state.context || state.context.state !== 'running' || !state.settings.ambienceEnabled || state.ambienceSource) return;
  try {
    const duration = manifest.ambient.duration;
    const length = Math.ceil(SAMPLE_RATE * duration);
    const buffer = state.context.createBuffer(1, length, SAMPLE_RATE);
    const samples = buffer.getChannelData(0);
    const random = randomFrom(seedFor(manifest.ambient.assetId, 3));
    const coefficient = 1 - Math.exp((-2 * Math.PI * 105) / SAMPLE_RATE);
    let filtered = 0;
    const phaseA = random() * Math.PI * 2;
    const phaseB = random() * Math.PI * 2;
    for (let index = 0; index < length; index += 1) {
      const time = index / SAMPLE_RATE;
      filtered += coefficient * (random() * 2 - 1 - filtered);
      const body = Math.sin(2 * Math.PI * 43 * time + phaseA) * 0.045 + Math.sin(2 * Math.PI * 68.5 * time + phaseB) * 0.018;
      samples[index] = filtered * 0.22 + body;
    }
    const fadeSamples = Math.floor(SAMPLE_RATE * 0.22);
    for (let index = 0; index < fadeSamples; index += 1) {
      const blend = index / fadeSamples;
      const endIndex = length - fadeSamples + index;
      samples[endIndex] = samples[endIndex] * (1 - blend) + samples[index] * blend;
    }
    const source = state.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(state.ambienceBus);
    source.onended = () => { if (state.ambienceSource === source) state.ambienceSource = null; };
    state.ambienceBus.gain.cancelScheduledValues(state.context.currentTime);
    state.ambienceBus.gain.setTargetAtTime(0.12, state.context.currentTime, 0.18);
    source.start();
    state.ambienceSource = source;
  } catch { state.ambienceSource = null; }
}

function stopAmbience(state) {
  if (!state?.context || !state.ambienceBus) return;
  const source = state.ambienceSource;
  state.ambienceBus.gain.cancelScheduledValues(state.context.currentTime);
  state.ambienceBus.gain.setTargetAtTime(0, state.context.currentTime, 0.06);
  if (source) {
    state.ambienceSource = null;
    try { source.stop(state.context.currentTime + 0.18); } catch { /* Already stopped. */ }
  }
}

function playNow(state, eventName) {
  if (!state.context || state.context.state !== 'running') return false;
  const profile = manifest.events[eventName];
  if (!profile) return false;
  const nowMs = performance.now();
  if (profile.group === 'hover') {
    if (!state.settings.hoverEnabled || !state.settings.masterEnabled || state.settings.masterVolume <= 0) return false;
    if (nowMs - state.lastHoverAt < 110) return false;
    state.lastHoverAt = nowMs;
    stopHoverVoices(state);
  } else {
    if (!state.settings.interactionEnabled || !state.settings.masterEnabled || state.settings.masterVolume <= 0) return false;
    stopHoverVoices(state);
  }
  const lastEvent = state.lastEventAt.get(eventName) || 0;
  if (nowMs - lastEvent < profile.cooldownMs) return false;
  state.lastEventAt.set(eventName, nowMs);
  const variations = buffersFor(state, eventName);
  if (!variations) return false;
  const lastVariant = state.lastVariant.get(eventName) ?? 1;
  const variant = lastVariant === 0 ? 1 : 0;
  state.lastVariant.set(eventName, variant);

  while (state.activeSources.size >= MAX_CONCURRENT) {
    const oldest = state.activeSources.values().next().value;
    if (!oldest) break;
    stopVoice(state, oldest, 0.012);
    state.activeSources.delete(oldest);
    state.activeHoverSources.delete(oldest);
  }
  try {
    const source = state.context.createBufferSource();
    const gain = state.context.createGain();
    const voice = { source, gain, stopped: false };
    source.buffer = variations[variant];
    gain.gain.value = profile.gain;
    source.connect(gain).connect(profile.group === 'hover' ? state.hoverBus : state.effectsBus);
    source.onended = () => {
      state.activeSources.delete(voice);
      state.activeHoverSources.delete(voice);
      try { source.disconnect(); gain.disconnect(); } catch { /* Already disconnected. */ }
    };
    state.activeSources.add(voice);
    if (profile.group === 'hover') state.activeHoverSources.add(voice);
    source.start();
    return true;
  } catch { return false; }
}

function flushPending(state) {
  const pending = state.pendingEvents.splice(0);
  for (const eventName of pending) playNow(state, eventName);
}

function unlockFromGesture(state, event) {
  if (!event?.isTrusted) return;
  const context = !state.context || state.context.state === 'closed' ? makeContext(state) : state.context;
  if (!context) return;
  if (context.state === 'running') {
    applySettings(state);
    return;
  }
  if (state.unlockPromise) return;
  try {
    state.unlockPromise = context.resume().then(() => {
      state.unlockPromise = null;
      if (context.state === 'running') {
        applySettings(state);
        scheduleEssentialPreload(state);
        flushPending(state);
      }
    }).catch(() => { state.unlockPromise = null; });
  } catch { state.unlockPromise = null; }
}

export function playFoglogAudioEvent(eventName, trustedEvent = null) {
  const state = getManager();
  if (!state || !manifest.events[eventName]) return false;
  if (state.context?.state === 'running') return playNow(state, eventName);
  if (trustedEvent?.isTrusted) unlockFromGesture(state, trustedEvent);
  if (state.unlockPromise) {
    if (state.pendingEvents.length < 4) state.pendingEvents.push(eventName);
    return true;
  }
  return false;
}

function isDisabled(target) {
  return target.matches(':disabled, [aria-disabled="true"]');
}

function findInteractiveTarget(event) {
  if (!(event.target instanceof Element)) return null;
  return event.target.closest('a[href], button, input[type="checkbox"], [role="button"], [role="tab"], [role="switch"], [role="option"], [role="combobox"], [data-audio-hover]');
}

function inferredEvent(target) {
  const explicit = target.getAttribute('data-audio-event');
  if (explicit && manifest.events[explicit]) return explicit;
  if (target.matches('[role="tab"]')) return 'ui.tab';
  if (target.matches('[role="switch"], input[type="checkbox"], [aria-pressed], [aria-expanded]')) return 'ui.toggle';
  if (target.matches('.back-link, [data-audio-back]')) return 'ui.back';
  return 'ui.click';
}

export function installFoglogAudioEvents() {
  const state = getManager();
  if (!state || typeof document === 'undefined') return () => {};
  if (state.cleanupDelegation) return () => {};
  const onPointerDown = (event) => unlockFromGesture(state, event);
  const onKeyDown = (event) => {
    if (!event.isTrusted) return;
    if (['Enter', ' ', 'Escape'].includes(event.key)) unlockFromGesture(state, event);
    const eventName = event.__foglogAudioEvent;
    if (eventName && manifest.events[eventName]) playFoglogAudioEvent(eventName, event);
  };
  const onPointerOver = (event) => {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    if (state.dragging) return;
    const target = event.target instanceof Element ? event.target.closest('[data-audio-hover]') || findInteractiveTarget(event) : null;
    if (!target || isDisabled(target) || target.hasAttribute('data-audio-silent') || target.getAttribute('data-audio-hover') === 'none') return;
    if (event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) return;
    const custom = target.getAttribute('data-audio-hover');
    const eventName = custom && manifest.events[custom] ? custom : 'ui.hover';
    playFoglogAudioEvent(eventName);
  };
  const onClick = (event) => {
    if (event.isTrusted) unlockFromGesture(state, event);
    const target = findInteractiveTarget(event);
    if (!target || isDisabled(target) || target.hasAttribute('data-audio-silent')) return;
    playFoglogAudioEvent(inferredEvent(target), event);
  };
  const onDragStart = () => { state.dragging = true; stopHoverVoices(state); };
  const onDragEnd = () => { state.dragging = false; };
  const onPageHide = () => {
    if (!state.persistTimer) return;
    window.clearTimeout(state.persistTimer);
    state.persistTimer = 0;
    persistSettings(state);
  };
  document.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('pointerover', onPointerOver, { passive: true });
  document.addEventListener('click', onClick);
  document.addEventListener('dragstart', onDragStart, true);
  document.addEventListener('dragend', onDragEnd, true);
  document.addEventListener('drop', onDragEnd, true);
  window.addEventListener('pagehide', onPageHide);
  const cleanup = () => {
    document.removeEventListener('pointerdown', onPointerDown);
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('pointerover', onPointerOver);
    document.removeEventListener('click', onClick);
    document.removeEventListener('dragstart', onDragStart, true);
    document.removeEventListener('dragend', onDragEnd, true);
    document.removeEventListener('drop', onDragEnd, true);
    window.removeEventListener('pagehide', onPageHide);
    state.cleanupDelegation = null;
  };
  state.cleanupDelegation = cleanup;
  return cleanup;
}
