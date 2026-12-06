import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';

const terms = [
  ['endgame-collapse', ['Endgame Collapse']],
  ['terror-radius', ['Terror Radius']],
  ['scratch-marks', ['Scratch Marks']],
  ['skill-check', ['Skill Check', 'Skill Checks']],
  ['bloodlust', ['Bloodlust']],
  ['regression', ['Regression']],
  ['generator', ['Generator', 'Generators']],
  ['pallet', ['Pallet', 'Pallets']],
  ['chase', ['Chase']],
  ['loop', ['Loop']],
  ['aura', ['Aura']],
  ['hatch', ['Hatch']],
  ['rescue', ['Rescue']],
  ['solo-queue', ['SoloQ']],
  ['jungle-gym', ['Jungle Gym']],
  ['tl-wall', ['T-L Wall', 'T&L Wall']],
  ['oblivious', ['Oblivious']],
  ['undetectable', ['Undetectable']],
];
let entryPromise;
let activeTipId;
let closeTimer;
let lastPointerType = 'mouse';
function getGlossaryEntry(id) {
  entryPromise ||= fetch('/gameplay-glossary.json').then((response) => {
    if (!response.ok) throw new Error('Glossary could not be loaded.');
    return response.json();
  }).then((entries) => new Map(entries.map((entry) => [entry.id, entry])));
  return entryPromise.then((entries) => entries.get(id));
}

export function GlossaryTip({ id, label }) {
  const tooltipId = useId();
  const [open, setOpen] = useState(false);
  const [entry, setEntry] = useState(null);
  const [error, setError] = useState(false);
  const [position, setPosition] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    getGlossaryEntry(id).then((value) => { if (active) setEntry(value || null); }).catch(() => { if (active) setError(true); });
    const update = () => {
      const anchor = [...document.querySelectorAll('[data-glossary-tip][aria-expanded="true"]')].find((item) => item.dataset.glossaryTip === id);
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const width = Math.min(340, window.innerWidth - 24);
      setPosition({ left: Math.min(Math.max(12, rect.left), window.innerWidth - width - 12), top: Math.min(rect.bottom + 8, window.innerHeight - 220), width });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    const close = (event) => { if (event.key === 'Escape') setOpen(false); };
    const closeOther = (event) => { if (event.detail !== id) setOpen(false); };
    document.addEventListener('keydown', close);
    document.addEventListener('foglog:glossary-open', closeOther);
    return () => {
      active = false;
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      document.removeEventListener('keydown', close);
      document.removeEventListener('foglog:glossary-open', closeOther);
    };
  }, [open, id]);

  const show = () => {
    clearTimeout(closeTimer);
    activeTipId = id;
    document.dispatchEvent(new CustomEvent('foglog:glossary-open', { detail: id }));
    setOpen(true);
  };
  const hide = () => {
    clearTimeout(closeTimer);
    setOpen(false);
    if (activeTipId === id) activeTipId = undefined;
  };
  const scheduleHide = () => {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      setOpen(false);
      if (activeTipId === id) activeTipId = undefined;
    }, 180);
  };
  const onPointerEnter = (event) => { if (event.pointerType === 'mouse') show(); };
  const onPointerLeave = (event) => { if (event.pointerType === 'mouse') scheduleHide(); };
  const onFocus = () => { if (lastPointerType !== 'touch') show(); };
  const onActivate = (event) => {
    if (event.nativeEvent.pointerType === 'touch') {
      if (open) hide(); else show();
    } else if (event.detail === 0) show();
  };
  const panel = open && position && typeof document !== 'undefined' ? createPortal(
    <aside className="glossary-tip-panel" id={tooltipId} style={{ left: position.left, top: position.top, width: position.width }} role="tooltip" onMouseEnter={() => clearTimeout(closeTimer)} onMouseLeave={scheduleHide}>
      {entry ? <><strong>{entry.term}<span>{entry.localizedTerm}</span></strong><p>{entry.definition}</p>{entry.example && <small>Ví dụ: {entry.example}</small>}<a href={`/knowledge/glossary/#${entry.id}`}>Mở mục từ ↗</a></> : error ? <p>Không tải được mục từ. Mở <a href={`/knowledge/glossary/#${id}`}>bảng thuật ngữ</a>.</p> : <p>Đang tải giải thích…</p>}
    </aside>, document.body,
  ) : null;

  return <>
    <button className="glossary-inline-term" type="button" data-glossary-tip={id} aria-expanded={open} aria-describedby={open ? tooltipId : undefined} aria-label={`Giải thích thuật ngữ ${label}`} onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave} onFocus={onFocus} onBlur={scheduleHide} onPointerDown={(event) => { lastPointerType = event.pointerType; if (event.pointerType === 'touch') { activeTipId = id; window.setTimeout(() => { lastPointerType = 'mouse'; }, 350); } }} onClick={onActivate}>{label}</button>
    {panel}
  </>;
}

export function findGlossaryTerms(text, maxTerms = 1) {
  if (maxTerms <= 0) return [];
  const candidates = terms.flatMap(([id, labels]) => labels.map((label) => ({ id, label })))
    .sort((a, b) => b.label.length - a.label.length);
  const found = [];
  for (const term of candidates) {
    const match = text.match(new RegExp(term.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
    if (!match) continue;
    const start = match.index ?? 0;
    const end = start + match[0].length;
    if (found.some((item) => start < item.end && end > item.start)) continue;
    found.push({ ...term, start, end, label: match[0] });
    if (found.length >= maxTerms) break;
  }
  return found.sort((a, b) => a.start - b.start);
}

export default function GlossaryText({ text = '', maxTerms = 1 }) {
  if (!text) return null;
  const selected = findGlossaryTerms(text, maxTerms);
  if (!selected.length) return text;
  const segments = [];
  let cursor = 0;
  for (const term of selected) {
    if (term.start > cursor) segments.push(text.slice(cursor, term.start));
    segments.push(<GlossaryTip key={`${term.id}-${term.start}`} id={term.id} label={term.label} />);
    cursor = term.end;
  }
  if (cursor < text.length) segments.push(text.slice(cursor));
  return segments;
}
