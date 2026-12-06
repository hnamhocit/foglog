import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import killersData from '../data/repositories/killers.js';
import perksData from '../data/repositories/perks.js';
import addonsData from '../data/repositories/addons.js';
import powersData from '../data/repositories/powers.js';
import GameAsset from './GameAsset.jsx';
import EntityPicker from './EntityPicker.jsx';
import PerkQuickPreview from './PerkQuickPreview.jsx';
import { getPerkRole } from '../lib/perk-role.js';
import { playFoglogAudioEvent } from '../audio/audio-manager.js';

const SETTINGS_KEY = 'foglog-entity-roulette-v1';
const SLOT_KEYS = ['killer', 'perk-1', 'perk-2', 'perk-3', 'perk-4', 'addon-1', 'addon-2'];
const PERK_KEYS = SLOT_KEYS.slice(1, 5);
const ADDON_KEYS = SLOT_KEYS.slice(5);
const DEFAULT_POOL = { killerPool: 'all', manualKillerIds: [], perkRole: 'killer', ownedOnly: false, ownedPerkIds: [], excludedPerkIds: [], categories: [], includeAddons: true, revealMode: 'simultaneous' };

function pickOne(items) { return items.length ? items[Math.floor(Math.random() * items.length)] : null; }
function sampleWithoutReplacement(items, count) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; }
  return copy.slice(0, count);
}
function validIds(value, records) { return Array.isArray(value) ? [...new Set(value.filter((id) => records.some((item) => item.id === id)))] : []; }
function readPool() {
  try {
    const value = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    return {
      ...DEFAULT_POOL,
      ...value,
      manualKillerIds: validIds(value.manualKillerIds, killersData),
      ownedPerkIds: validIds(value.ownedPerkIds, perksData),
      excludedPerkIds: validIds(value.excludedPerkIds, perksData),
      perkRole: value.perkRole === 'survivor' ? 'survivor' : 'killer',
      categories: Array.isArray(value.categories) ? [...new Set(value.categories.filter((category) => perksData.some((perk) => perk.categories?.includes(category))))] : [],
      killerPool: ['all', 'favorites', 'manual'].includes(value.killerPool) ? value.killerPool : 'all',
      revealMode: value.revealMode === 'sequential' ? 'sequential' : 'simultaneous',
    };
  } catch { return { ...DEFAULT_POOL }; }
}
function readFavorites() {
  try { return validIds(JSON.parse(localStorage.getItem('foglog-favorite-killers') || '[]'), killersData); } catch { return []; }
}
function entityForSlot(key, value, killers, perks, addons) {
  if (!value) return null;
  if (key === 'killer') return killers.find((item) => item.id === value) || null;
  if (key.startsWith('perk')) return perks.find((item) => item.id === value) || null;
  return addons.find((item) => item.id === value) || null;
}
function entryId(item) { return item?.id || null; }

function RouletteLane({ lane, onComplete, onCross, reducedMotion }) {
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const frameRef = useRef(0);
  const activeRef = useRef(true);
  const onCompleteRef = useRef(onComplete);
  const onCrossRef = useRef(onCross);
  onCompleteRef.current = onComplete;
  onCrossRef.current = onCross;

  useEffect(() => {
    if (!lane || !trackRef.current || !viewportRef.current) return undefined;
    activeRef.current = true;
    const track = trackRef.current;
    const viewport = viewportRef.current;
    track.style.transform = 'translate3d(0,0,0)';
    let startAt = 0;
    let lastIndex = -1;
    let decelerationSent = false;
    const target = track.children[lane.targetIndex];
    if (!target) { onCompleteRef.current(lane.key, lane.result); return undefined; }
    const trackRect = track.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const targetOffset = targetRect.left - trackRect.left + targetRect.width / 2 - viewport.clientWidth / 2;
    const stride = track.children[1] ? track.children[1].getBoundingClientRect().left - track.children[0].getBoundingClientRect().left : targetRect.width;
    const finish = () => {
      if (!activeRef.current) return;
      track.style.transform = `translate3d(${-targetOffset}px,0,0)`;
      activeRef.current = false;
      onCompleteRef.current(lane.key, lane.result);
    };
    if (reducedMotion || lane.duration <= 0) { finish(); return undefined; }
    const tick = (timestamp) => {
      if (!activeRef.current) return;
      if (!startAt) startAt = timestamp;
      const elapsed = timestamp - startAt - lane.delay;
      if (elapsed < 0) { frameRef.current = requestAnimationFrame(tick); return; }
      const progress = Math.min(1, elapsed / lane.duration);
      const eased = progress < 0.5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;
      const distance = targetOffset * eased;
      track.style.transform = `translate3d(${-distance}px,0,0)`;
      const centerIndex = Math.round((distance + viewport.clientWidth / 2 - targetRect.width / 2) / Math.max(1, stride));
      if (centerIndex !== lastIndex) { if (lastIndex !== -1) onCrossRef.current(lane.key, progress); lastIndex = centerIndex; }
      if (!decelerationSent && progress >= 0.72) { decelerationSent = true; onCrossRef.current(lane.key, 'decelerating'); }
      if (progress >= 1) { finish(); return; }
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => { activeRef.current = false; if (frameRef.current) cancelAnimationFrame(frameRef.current); };
  }, [lane, reducedMotion]);

  return <div className={`entity-roulette-lane${lane?.isPrimary ? ' is-primary' : ''}`} aria-label={`${lane?.label || 'Vị trí'} đang quay`}>
    <div className="entity-roulette-lane-label">{lane?.label}</div>
    <div className="entity-roulette-window" ref={viewportRef}>
      <i className="entity-roulette-marker" aria-hidden="true" />
      <div className="entity-roulette-track" ref={trackRef}>
        {(lane?.items || []).map((item, index) => <div className="entity-roulette-item" key={`${lane.key}-${index}`}>
          {index === lane.targetIndex
            ? <GameAsset entityId={item?.id} assetId={item?.artwork?.assetId || item?.assetId} alt={item?.name || 'Ứng viên roulette'} decorative fit="contain" className={lane.kind === 'killer' ? 'entity-roulette-portrait' : 'entity-roulette-icon'} sizes={lane.kind === 'killer' ? '96px' : '64px'} priority />
            : <span className="entity-roulette-item-mark" aria-hidden="true">///</span>}
          <span>{item?.name || '—'}</span>
        </div>)}
      </div>
      <span className="entity-roulette-edge entity-roulette-edge-left" aria-hidden="true" /><span className="entity-roulette-edge entity-roulette-edge-right" aria-hidden="true" />
    </div>
  </div>;
}

export default function EntityRoulette({ killers = killersData, perks = perksData, addons = addonsData, powers = powersData, triggerClassName = 'button button-quiet', triggerLabel = "The Entity's Roulette", triggerIcon = '⤨', triggerRef: externalTriggerRef, showTrigger = true, openRequest = 0 }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('full');
  const [pool, setPool] = useState({ ...DEFAULT_POOL });
  const [favorites, setFavorites] = useState([]);
  const [loadedSettings, setLoadedSettings] = useState(false);
  const [results, setResults] = useState(() => Object.fromEntries(SLOT_KEYS.map((key) => [key, null])));
  const [locks, setLocks] = useState(() => Object.fromEntries(SLOT_KEYS.map((key) => [key, false])));
  const [spinPlan, setSpinPlan] = useState(null);
  const [finished, setFinished] = useState([]);
  const [message, setMessage] = useState('Chọn chế độ, rồi để The Entity định đoạt loadout.');
  const [busy, setBusy] = useState(false);
  const [revealQueue, setRevealQueue] = useState([]);
  const internalTriggerRef = useRef(null);
  const triggerRef = externalTriggerRef || internalTriggerRef;
  const closeRef = useRef(null);
  const settingsRef = useRef(null);
  const completionSetRef = useRef(new Set());
  const categoryList = useMemo(() => [...new Set(perks.flatMap((perk) => perk.categories || []))].sort(), [perks]);

  useEffect(() => { const stored = readPool(); setPool(stored); setFavorites(readFavorites()); setLoadedSettings(true); }, []);
  useEffect(() => { if (openRequest) { setFavorites(readFavorites()); setOpen(true); setMessage('Chọn chế độ, rồi để The Entity định đoạt loadout.'); } }, [openRequest]);
  useEffect(() => { if (loadedSettings) { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(pool)); } catch { /* Preferences remain usable in this session. */ } } }, [pool, loadedSettings]);
  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => closeRef.current?.focus());
    const onKeyDown = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); closeDialog(); }
      if (event.key === 'Tab') {
        const dialog = document.querySelector('.entity-roulette-dialog');
        const focusable = [...(dialog?.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), summary, a[href]') || [])].filter((node) => node.getClientRects().length);
        if (!focusable.length) return;
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown); document.body.style.overflow = previousOverflow; previousFocus?.focus?.(); };
  }, [open]);

  function closeDialog() { setOpen(false); setBusy(false); setSpinPlan(null); setFinished([]); setRevealQueue([]); playFoglogAudioEvent('modal.close'); }
  const setPreference = (key, value) => setPool((current) => ({ ...current, [key]: value }));
  const changeList = (key, id, checked) => setPool((current) => { const next = new Set(current[key]); if (checked) next.add(id); else next.delete(id); return { ...current, [key]: [...next] }; });
  const changePerkRole = (role) => {
    setPool((current) => ({ ...current, perkRole: role, ownedPerkIds: current.ownedPerkIds.filter((id) => getPerkRole(perks.find((perk) => perk.id === id)) === role), excludedPerkIds: current.excludedPerkIds.filter((id) => getPerkRole(perks.find((perk) => perk.id === id)) === role) }));
    const invalidKeys = PERK_KEYS.filter((key) => results[key] && getPerkRole(perks.find((perk) => perk.id === results[key])) !== role);
    if (invalidKeys.length) {
      setResults((current) => ({ ...current, ...Object.fromEntries(invalidKeys.map((key) => [key, null])) }));
      setLocks((current) => ({ ...current, ...Object.fromEntries(invalidKeys.map((key) => [key, false])) }));
      setMessage('Đã gỡ slot Perk không tương thích với vai trò mới.');
    }
  };
  const selectMode = (id, event) => {
    const role = id === 'perks' ? pool.perkRole : 'killer';
    const invalidKeys = PERK_KEYS.filter((key) => results[key] && getPerkRole(perks.find((perk) => perk.id === results[key])) !== role);
    if (invalidKeys.length) {
      setResults((current) => ({ ...current, ...Object.fromEntries(invalidKeys.map((key) => [key, null])) }));
      setLocks((current) => ({ ...current, ...Object.fromEntries(invalidKeys.map((key) => [key, false])) }));
      setMessage('Đã gỡ slot Perk không tương thích với vai trò mới.');
    }
    setMode(id);
    if (id !== 'perks') setPool((current) => ({ ...current, perkRole: 'killer', ownedPerkIds: current.ownedPerkIds.filter((perkId) => getPerkRole(perks.find((perk) => perk.id === perkId)) === 'killer'), excludedPerkIds: current.excludedPerkIds.filter((perkId) => getPerkRole(perks.find((perk) => perk.id === perkId)) === 'killer') }));
    if (id === 'custom' && settingsRef.current) settingsRef.current.open = true;
    setMessage(id === 'custom' ? 'Pool Killer tùy chỉnh đã bật. Mở phần cấu hình bên dưới.' : 'Kết quả sẽ được chọn từ pool tương thích.');
    playFoglogAudioEvent('ui.tab', event.nativeEvent);
  };
  const toggleLock = (key, event) => { setLocks((current) => ({ ...current, [key]: !current[key] })); playFoglogAudioEvent('roulette.lock', event.nativeEvent); };
  const killerCandidates = useMemo(() => {
    if (pool.killerPool === 'favorites') return killers.filter((item) => favorites.includes(item.id));
    if (pool.killerPool === 'manual') return killers.filter((item) => pool.manualKillerIds.includes(item.id));
    return killers;
  }, [killers, pool.killerPool, pool.manualKillerIds, favorites]);
  const activePerkRole = mode === 'perks' ? pool.perkRole : 'killer';
  const rolePerks = useMemo(() => perks.filter((perk) => getPerkRole(perk) === activePerkRole), [perks, activePerkRole]);
  const perkCandidates = useMemo(() => rolePerks.filter((perk) => (!pool.ownedOnly || pool.ownedPerkIds.includes(perk.id)) && !pool.excludedPerkIds.includes(perk.id) && (!pool.categories.length || (perk.categories || []).some((category) => pool.categories.includes(category)))), [rolePerks, pool.ownedOnly, pool.ownedPerkIds, pool.excludedPerkIds, pool.categories]);
  const activeKeys = () => mode === 'killer' ? ['killer'] : mode === 'perks' ? PERK_KEYS : ['killer', ...PERK_KEYS, ...(pool.includeAddons ? ADDON_KEYS : [])];

  const roll = (event, forceAll = false) => {
    if (busy) return;
    const active = activeKeys();
    const rollingKeys = active.filter((key) => forceAll || !locks[key] || !results[key]);
    if (!rollingKeys.length) { setMessage('Mọi slot đang chọn đều khóa. Mở khóa slot hoặc chọn ngẫu nhiên cả bộ.'); playFoglogAudioEvent('ui.error', event?.nativeEvent); return; }
    if ((mode === 'full' || mode === 'custom') && !killerCandidates.length) { setMessage(pool.killerPool === 'favorites' ? 'Chưa có Killer yêu thích. Hãy thêm trong roster hoặc chọn nhóm Killer khác.' : 'Chưa có Killer nào trong pool tùy chỉnh.'); playFoglogAudioEvent('ui.error', event?.nativeEvent); return; }
    const openPerkKeys = rollingKeys.filter((key) => PERK_KEYS.includes(key));
    const reservedPerks = PERK_KEYS.filter((key) => !openPerkKeys.includes(key)).map((key) => results[key]).filter(Boolean);
    const availablePerks = perkCandidates.filter((perk) => !reservedPerks.includes(perk.id));
    if (openPerkKeys.length && availablePerks.length < openPerkKeys.length) { setMessage(`Pool có ${availablePerks.length} perk hợp lệ cho ${openPerkKeys.length} slot đang mở. Bỏ bớt loại trừ hoặc category.`); playFoglogAudioEvent('ui.error', event?.nativeEvent); return; }

    const nextResults = { ...results };
    let selectedKiller = killers.find((killer) => killer.id === nextResults.killer) || null;
    if (rollingKeys.includes('killer')) {
      let candidates = killerCandidates;
      const preservedAddons = ADDON_KEYS.filter((key) => !rollingKeys.includes(key) && nextResults[key]);
      if (preservedAddons.length) { const ids = preservedAddons.map((key) => nextResults[key]); candidates = candidates.filter((killer) => ids.every((id) => addons.some((addon) => addon.id === id && addon.killerId === killer.id))); }
      selectedKiller = pickOne(candidates);
      if (!selectedKiller) { setMessage('Không có Killer tương thích với Add-on đang khóa. Mở khóa Add-on để đổi Killer.'); playFoglogAudioEvent('ui.error', event?.nativeEvent); return; }
      nextResults.killer = selectedKiller.id;
    }
    sampleWithoutReplacement(availablePerks, openPerkKeys.length).forEach((perk, index) => { nextResults[openPerkKeys[index]] = entryId(perk); });
    const addonKeys = rollingKeys.filter((key) => ADDON_KEYS.includes(key));
    if (addonKeys.length) {
      const chosenKiller = selectedKiller || killers.find((killer) => killer.id === nextResults.killer);
      if (chosenKiller) {
        const lockedIds = ADDON_KEYS.filter((key) => !addonKeys.includes(key)).map((key) => nextResults[key]).filter(Boolean);
        const eligible = addons.filter((addon) => addon.killerId === chosenKiller.id && !lockedIds.includes(addon.id));
        sampleWithoutReplacement(eligible, Math.min(addonKeys.length, eligible.length)).forEach((addon, index) => { nextResults[addonKeys[index]] = addon.id; });
        addonKeys.slice(eligible.length).forEach((key) => { nextResults[key] = null; });
      } else addonKeys.forEach((key) => { nextResults[key] = null; });
    }
    if (rollingKeys.includes('killer') && selectedKiller) ADDON_KEYS.forEach((key) => { const addon = addons.find((item) => item.id === nextResults[key]); if (addon && addon.killerId !== selectedKiller.id) nextResults[key] = null; });

    const idsForLanes = rollingKeys.filter((key) => nextResults[key]);
    if (!idsForLanes.length) { setMessage('Không có slot hợp lệ để quay. Kiểm tra pool perk và add-on.'); return; }
    if (forceAll) setLocks(Object.fromEntries(SLOT_KEYS.map((key) => [key, false])));
    const sequential = pool.revealMode === 'sequential';
    const plan = {};
    idsForLanes.forEach((key, index) => {
      const kind = key === 'killer' ? 'killer' : key.startsWith('perk') ? 'perk' : 'addon';
      const data = kind === 'killer' ? killers : kind === 'perk' ? perkCandidates : addons;
      const result = data.find((item) => item.id === nextResults[key]);
      const targetIndex = sequential && idsForLanes.length > 1 ? (idsForLanes.length <= 4 ? 16 : 12) : 35 + Math.floor(Math.random() * 4);
      const items = Array.from({ length: targetIndex + 10 }, () => pickOne(data)).filter(Boolean);
      items.splice(targetIndex, 0, result);
      const duration = sequential && idsForLanes.length > 4 ? Math.max(620, 760 - (idsForLanes.length - 5) * 24) : sequential && idsForLanes.length > 1 ? 1180 : 4100 + Math.random() * 600 + index * 110;
      plan[key] = { key, kind, label: key === 'killer' ? 'KILLER' : key.startsWith('perk') ? `PERK ${key.slice(-1)}` : `ADD-ON ${key.slice(-1)}`, items, result: nextResults[key], targetIndex, duration, delay: sequential ? index * (duration + 90) : index * 115, isPrimary: key === 'killer' || key === 'perk-1' };
    });
    setFinished([]); completionSetRef.current = new Set(); setSpinPlan({ plan, finalResults: nextResults, activeKeys: rollingKeys });
    setBusy(true); setMessage('The Entity đã chọn kết quả. Đang quay…'); playFoglogAudioEvent('roulette.start', event?.nativeEvent);
  };

  const onComplete = (key, result) => {
    if (completionSetRef.current.has(key)) return;
    completionSetRef.current.add(key); setResults((current) => ({ ...current, [key]: result })); setFinished((current) => [...current, key]); setRevealQueue((current) => [...current, key]); playFoglogAudioEvent('roulette.reveal');
    if (spinPlan && completionSetRef.current.size >= Object.keys(spinPlan.plan).length) { setBusy(false); setSpinPlan(null); setMessage('Loadout ngẫu nhiên đã hoàn tất — không phải gợi ý meta.'); playFoglogAudioEvent('roulette.complete'); }
  };
  const onCross = (key, value) => { if (value === 'decelerating') { if (key === Object.keys(spinPlan?.plan || {})[0]) playFoglogAudioEvent('roulette.decelerate'); return; } playFoglogAudioEvent('roulette.tick'); };
  const skip = () => { if (!spinPlan) return; const current = spinPlan; setResults(current.finalResults); setFinished((old) => [...new Set([...old, ...Object.keys(current.plan)])]); setRevealQueue((old) => [...new Set([...old, ...Object.keys(current.plan)])]); setBusy(false); setSpinPlan(null); completionSetRef.current = new Set(Object.keys(current.plan)); playFoglogAudioEvent('roulette.reveal'); playFoglogAudioEvent('roulette.complete'); setMessage('Loadout ngẫu nhiên đã hoàn tất — không phải gợi ý meta.'); };
  const reset = (event) => { setResults(Object.fromEntries(SLOT_KEYS.map((key) => [key, null]))); setLocks(Object.fromEntries(SLOT_KEYS.map((key) => [key, false]))); setFinished([]); setRevealQueue([]); setMessage('Slot đã đặt lại. Kết quả mới được chọn trước mỗi lần quay.'); playFoglogAudioEvent('ui.back', event.nativeEvent); };
  const saveBuild = (event) => {
    const killer = killers.find((item) => item.id === results.killer); const perkIds = PERK_KEYS.map((key) => results[key]);
    if (!killer || perkIds.some((id) => !id || getPerkRole(perks.find((perk) => perk.id === id)) !== 'killer') || new Set(perkIds).size !== 4) { setMessage('Cần một Killer và bốn Killer Perk khác nhau để lưu build.'); playFoglogAudioEvent('ui.error', event.nativeEvent); return; }
    const addonIds = ADDON_KEYS.map((key) => results[key]).filter((id) => addons.some((addon) => addon.id === id && addon.killerId === killer.id));
    const saved = { id: globalThis.crypto?.randomUUID?.() || String(Date.now()), name: `Thử thách · ${killer.name}`, killerId: killer.id, perkIds, addonIds, createdAt: new Date().toISOString(), source: 'entity-roulette' };
    try { const current = JSON.parse(localStorage.getItem('foglog-saved-builds') || '[]'); const next = [saved, ...(Array.isArray(current) ? current.filter((item) => item.id !== saved.id) : [])].slice(0, 12); localStorage.setItem('foglog-saved-builds', JSON.stringify(next)); window.dispatchEvent(new CustomEvent('foglog:saved-builds-change', { detail: next })); setMessage('Đã lưu thử thách trong Saved Builds trên thiết bị này.'); playFoglogAudioEvent('build.complete', event.nativeEvent); }
    catch { setMessage('Trình duyệt không cho phép lưu build local.'); playFoglogAudioEvent('ui.error', event.nativeEvent); }
  };
  const copyLoadout = async (event) => {
    const killer = killers.find((item) => item.id === results.killer); const lines = [killer?.name, ...PERK_KEYS.map((key) => perks.find((item) => item.id === results[key])?.name).filter(Boolean), ...ADDON_KEYS.map((key) => addons.find((item) => item.id === results[key])?.name).filter(Boolean)].filter(Boolean);
    try { await navigator.clipboard.writeText(lines.join('\n')); setMessage('Đã copy tên loadout.'); playFoglogAudioEvent('ui.confirm', event.nativeEvent); } catch { setMessage(lines.join(' · ')); playFoglogAudioEvent('ui.error', event.nativeEvent); }
  };

  const slotKeys = mode === 'killer' ? ['killer'] : mode === 'perks' ? PERK_KEYS : ['killer', ...PERK_KEYS, ...(pool.includeAddons ? ADDON_KEYS : [])];
  const completeBuild = Boolean(results.killer && PERK_KEYS.every((key) => results[key] && getPerkRole(perks.find((perk) => perk.id === results[key])) === 'killer') && new Set(PERK_KEYS.map((key) => results[key])).size === 4);
  const detailHref = (key, item) => key === 'killer' ? `/killers/${item.slug}/` : key.startsWith('perk') ? `/perks/${item.slug}/` : `/addons/${item.slug}/`;
  const detailSummary = (key, item) => key === 'killer' ? (powers.find((power) => power.killerId === item.id)?.summary || item.powerName || 'Mở hồ sơ để xem Power') : item.summary || item.effect || 'Mở hồ sơ để xem chi tiết';
  const openDialog = (event) => { setFavorites(readFavorites()); setOpen(true); setMessage('Chọn chế độ, rồi để The Entity định đoạt loadout.'); playFoglogAudioEvent('modal.open', event.nativeEvent); };

  return <>
    {showTrigger && <button ref={triggerRef} type="button" className={triggerClassName} onClick={openDialog} data-audio-silent>{triggerLabel} {triggerIcon && <span aria-hidden="true">{triggerIcon}</span>}</button>}
    {open && typeof document !== 'undefined' && createPortal(<div className="entity-roulette-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) closeDialog(); }}>
      <section className="entity-roulette-dialog" role="dialog" aria-modal="true" aria-labelledby="entity-roulette-title" aria-describedby="entity-roulette-description">
        <div className="entity-roulette-topline"><p className="eyebrow">RANDOM GAMEPLAY CHALLENGE / NO WAGERING</p><button ref={closeRef} type="button" className="entity-roulette-close" aria-label="Đóng roulette" onClick={closeDialog} data-audio-silent>×</button></div>
        <div className="entity-roulette-heading"><div><h2 id="entity-roulette-title">THE ENTITY'S <span>ROULETTE</span></h2><p id="entity-roulette-description">Kết quả được rút ngẫu nhiên từ gameplay database, trước khi animation bắt đầu.</p></div><span className="entity-roulette-sigil" aria-hidden="true">FOG</span></div>
        <div className="entity-roulette-mode" role="group" aria-label="Chọn chế độ roulette">{[['killer', 'Random Killer'], ['perks', `Random ${pool.perkRole === 'survivor' ? 'Survivor' : 'Killer'} Perks`], ['full', 'Killer Full Loadout'], ['custom', 'Custom Killer Pool']].map(([id, label]) => <button key={id} type="button" disabled={busy} aria-pressed={mode === id} className={mode === id ? 'is-current' : ''} onClick={(event) => selectMode(id, event)} data-audio-silent>{label}</button>)}</div>
        <details className="entity-roulette-settings" ref={settingsRef}>
          <summary>Candidate pool <span>{killers.length} Killers · {perks.length} Perks · {addons.length} Add-ons</span></summary>
          <div className="entity-roulette-settings-grid">
            <label className="field"><span>Nhóm Killer</span><select value={pool.killerPool} onChange={(event) => setPreference('killerPool', event.target.value)}><option value="all">Tất cả Killer</option><option value="favorites">Killer yêu thích ({favorites.length})</option><option value="manual">Chọn thủ công</option></select></label>
            <label className="field"><span>Vai trò Random Perks {mode !== 'perks' && '(Full Loadout luôn dùng Killer)'}</span><select value={mode === 'perks' ? pool.perkRole : 'killer'} disabled={busy || mode !== 'perks'} onChange={(event) => changePerkRole(event.target.value)}><option value="killer">Killer</option><option value="survivor">Survivor</option></select></label>
            <label className="entity-roulette-check"><input type="checkbox" checked={pool.ownedOnly} onChange={(event) => setPreference('ownedOnly', event.target.checked)} /><span>Chỉ dùng perk đã mở khóa</span></label>
            <label className="entity-roulette-check"><input type="checkbox" checked={pool.includeAddons} onChange={(event) => setPreference('includeAddons', event.target.checked)} /><span>Quay tối đa 2 Add-on tương thích</span></label>
            <label className="field"><span>Cách reveal</span><select value={pool.revealMode} onChange={(event) => setPreference('revealMode', event.target.value)}><option value="simultaneous">Đồng thời · dừng lệch nhịp</option><option value="sequential">Lần lượt · từng slot</option></select></label>
          </div>
          {pool.killerPool === 'manual' && <details className="entity-roulette-list"><summary>Chọn Killer ({pool.manualKillerIds.length})</summary><EntityPicker items={killers} value={pool.manualKillerIds} onChange={(value) => setPreference('manualKillerIds', value)} label="Tìm Killers cho roulette" placeholder="Tên Killer hoặc tên Việt…" multiple /></details>}
          <details className="entity-roulette-list"><summary>{activePerkRole === 'survivor' ? 'Survivor' : 'Killer'} Perks đã mở khóa ({pool.ownedPerkIds.length})</summary><div className="entity-roulette-list-tools"><button type="button" onClick={(event) => { setPreference('ownedPerkIds', rolePerks.map((item) => item.id)); playFoglogAudioEvent('ui.click', event.nativeEvent); }}>Chọn tất cả</button><button type="button" onClick={(event) => { setPreference('ownedPerkIds', []); playFoglogAudioEvent('ui.back', event.nativeEvent); }}>Bỏ chọn</button></div><EntityPicker items={rolePerks} value={pool.ownedPerkIds} onChange={(value) => setPreference('ownedPerkIds', value)} label={`Tìm ${activePerkRole} Perks đã mở khóa`} placeholder="Tên perk, tiếng Việt hoặc hiệu ứng…" multiple /></details>
          <details className="entity-roulette-list"><summary>Loại trừ {activePerkRole} Perks ({pool.excludedPerkIds.length}) · categories ({pool.categories.length})</summary><div className="entity-roulette-category-list">{categoryList.map((category) => <label key={category}><input type="checkbox" checked={pool.categories.includes(category)} onChange={(event) => changeList('categories', category, event.target.checked)} />{category}</label>)}</div><EntityPicker items={rolePerks} value={pool.excludedPerkIds} onChange={(value) => setPreference('excludedPerkIds', value)} label={`Tìm ${activePerkRole} Perks cần loại trừ`} placeholder="Tên perk, tiếng Việt hoặc hiệu ứng…" multiple /></details>
        </details>
        {mode !== 'perks' && pool.killerPool === 'favorites' && !killerCandidates.length && <p className="entity-roulette-note">Chưa có Killer yêu thích — thay đổi trong roster hoặc dùng pool khác.</p>}
        {mode !== 'perks' && pool.killerPool === 'manual' && !killerCandidates.length && <p className="entity-roulette-note">Chưa chọn Killer cho pool thủ công.</p>}
        {pool.ownedOnly && !pool.ownedPerkIds.length && mode !== 'killer' && <p className="entity-roulette-note">Bật “perk đã mở khóa” nhưng danh sách đang trống. Chọn các perk của bạn trong Candidate pool.</p>}
        <div className={`entity-roulette-stage${busy ? ' is-spinning' : ''}${pool.revealMode === 'sequential' ? ' is-sequential' : ''}`}>
          <div className="entity-roulette-stage-header"><p className="eyebrow">{busy ? 'THE FOG IS MOVING' : 'THE ENTITY IS WAITING'}</p><span aria-hidden="true">{busy ? '···' : '///'}</span></div>
          {busy && spinPlan && <div className="entity-roulette-lanes">{Object.values(spinPlan.plan).map((lane) => <RouletteLane key={`${lane.key}-${spinPlan.activeKeys.join('-')}`} lane={lane} reducedMotion={window.matchMedia('(prefers-reduced-motion: reduce)').matches} onComplete={onComplete} onCross={onCross} />)}</div>}
          {!busy && results[slotKeys[0]] && <div className="entity-roulette-results" aria-live="polite">{slotKeys.map((key) => { const item = entityForSlot(key, results[key], killers, perks, addons); if (!item) return null; const revealed = revealQueue.includes(key) || !finished.length; return <article className={`entity-roulette-result${revealed ? ' is-revealed' : ''}`} key={key}>
            <button type="button" className={`entity-roulette-lock${locks[key] ? ' is-locked' : ''}`} aria-pressed={locks[key]} aria-label={`${locks[key] ? 'Mở khóa' : 'Khóa'} ${key}`} onClick={(event) => toggleLock(key, event)} data-audio-silent>{locks[key] ? '▣' : '□'}</button>
            {key.startsWith('perk') && <PerkQuickPreview perk={item} iconSize="roulette" />}
            <a href={detailHref(key, item)} className="entity-roulette-result-link">{!key.startsWith('perk') && <GameAsset entityId={item.id} assetId={item.artwork?.assetId || item.assetId} alt="" decorative fit="contain" className={key === 'killer' ? 'entity-roulette-result-portrait' : 'entity-roulette-result-icon'} sizes={key === 'killer' ? '88px' : '64px'} frameRarity={item.rarity} />}<span className="eyebrow">{key === 'killer' ? 'KILLER' : key.startsWith('perk') ? 'PERK' : 'ADD-ON'}</span><strong>{item.name}</strong><small>{item.localizedName || item.powerName || item.sourceKiller || item.killerName || ''}</small><span className="entity-roulette-result-detail">{detailSummary(key, item)} ↗</span></a>
          </article>; })}</div>}
          {!busy && !results[slotKeys[0]] && <div className="entity-roulette-idle"><span aria-hidden="true">𖤐</span><p>Mở pool nếu cần tinh chỉnh.<br/>Mỗi kết quả được chọn đồng đều trước khi quay.</p></div>}
        </div>
        <p className="entity-roulette-status" role="status" aria-live="polite">{message}</p>
        <div className="entity-roulette-actions">{!busy ? <><button type="button" className="button button-primary" onClick={(event) => roll(event)} data-audio-silent>{results[slotKeys[0]] ? 'Quay lại slot chưa khóa' : 'Bắt đầu roulette'} <span aria-hidden="true">↗</span></button><button type="button" className="button button-secondary" onClick={(event) => roll(event, true)} disabled={mode === 'perks' ? perkCandidates.length < 4 : !killerCandidates.length || (mode !== 'killer' && perkCandidates.length < 4)} data-audio-silent>Ngẫu nhiên cả bộ</button>{results[slotKeys[0]] && <><button type="button" className="text-button" onClick={reset} data-audio-silent>Đặt lại tất cả</button><button type="button" className="text-button" onClick={(event) => { setLocks(Object.fromEntries(SLOT_KEYS.map((key) => [key, false]))); setResults(Object.fromEntries(SLOT_KEYS.map((key) => [key, null]))); setFinished([]); setRevealQueue([]); roll(event, true); }} data-audio-silent>Thử thách mới ↗</button></>}</> : <button type="button" className="button button-secondary" onClick={skip} data-audio-silent>Bỏ qua animation <span aria-hidden="true">»</span></button>}</div>
        {completeBuild && !busy && (mode === 'full' || mode === 'custom') && <div className="entity-roulette-build-actions"><p className="eyebrow">RANDOMIZED CHALLENGE · NOT AN EDITORIAL BUILD</p><button type="button" className="button button-secondary" onClick={saveBuild} data-audio-silent>Lưu build</button><button type="button" className="button button-secondary" onClick={copyLoadout} data-audio-silent>Copy loadout</button><a className="button button-quiet" href={`/builds/?k=${killers.find((item) => item.id === results.killer)?.slug}&p=${PERK_KEYS.map((key) => results[key]).join(',')}&a=${ADDON_KEYS.map((key) => results[key]).filter(Boolean).join(',')}`}>Mở Build Creator ↗</a></div>}
        <p className="entity-roulette-footnote">FOGLOG randomizer · không có tiền cược, tiền ảo hay phần thưởng vật chất. Kết quả không phải build meta đã thống kê.</p>
      </section>
    </div>, document.body)}
  </>;
}
