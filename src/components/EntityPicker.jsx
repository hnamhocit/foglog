import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import GameAsset from './GameAsset.jsx';
import { normalizeSearch } from '../lib/search-normalize.js';

const DEFAULT_LIMIT = 40;
const nameOf = (item) => item?.name || item?.title || 'Không rõ';
const imageIdOf = (item) => item?.assetId || item?.artwork?.assetId;
const secondaryOf = (item) => item?.localizedName || item?.sourceKiller || item?.sourceSurvivor || item?.killerName || item?.powerName || item?.rarity || '';
const detailOf = (item) => item?.summary || item?.effect || item?.mechanic || item?.category || '';

/** Searchable picker for gameplay entities. Renders only the first 40 filtered rows. */
export default function EntityPicker({
  items = [], value = '', onChange, label = 'Chọn thực thể', placeholder = 'Tìm theo tên, tiếng Việt hoặc hiệu ứng…',
  multiple = false, allowEmpty = false, emptyLabel = 'Xóa lựa chọn', disabledIds = [], className = '', compact = false,
  getName = nameOf, getSecondary = secondaryOf, getDetail = detailOf, limit = DEFAULT_LIMIT,
  getEntityId = (item) => item?.entityId || item?.id,
}) {
  const id = useId();
  const triggerRef = useRef(null);
  const searchRef = useRef(null);
  const popupRef = useRef(null);
  const optionRefs = useRef([]);
  const selectedIds = multiple ? (Array.isArray(value) ? value : []) : [];
  const selected = multiple ? null : items.find((item) => item.id === value);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 300, maxHeight: 320 });
  const listId = `${id}-options`;
  const disabled = useMemo(() => new Set(disabledIds), [disabledIds]);
  const searchIndex = useMemo(() => new Map(items.map((item) => [item.id, normalizeSearch([
    getName(item), getSecondary(item), getDetail(item), item.aliases?.join(' '), item.historicalNames?.join(' '), item.sourceKiller, item.sourceSurvivor,
  ].filter(Boolean).join(' '))])), [items, getName, getSecondary, getDetail]);
  const matches = useMemo(() => {
    const needle = normalizeSearch(query);
    return items.filter((item) => !needle || searchIndex.get(item.id)?.includes(needle)).slice(0, limit);
  }, [items, limit, query, searchIndex]);

  useEffect(() => {
    if (!open) return undefined;
    const place = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const gutter = 12;
      const width = Math.min(Math.max(rect.width, 280), window.innerWidth - gutter * 2);
      const left = Math.max(gutter, Math.min(rect.left, window.innerWidth - width - gutter));
      const below = window.innerHeight - rect.bottom - gutter;
      const above = rect.top - gutter;
      const maxHeight = Math.max(80, Math.min(380, Math.max(below, above)));
      const top = below >= Math.min(260, maxHeight) || below >= above ? rect.bottom + 6 : Math.max(gutter, rect.top - maxHeight - 6);
      setPosition({ top, left, width, maxHeight });
    };
    place();
    const focusTimer = window.requestAnimationFrame(() => searchRef.current?.focus());
    const closeOutside = (event) => {
      if (!popupRef.current?.contains(event.target) && !triggerRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnFocusOutside = (event) => {
      if (!popupRef.current?.contains(event.target) && !triggerRef.current?.contains(event.target)) setOpen(false);
    };
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOnFocusOutside);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOnFocusOutside);
    };
  }, [open]);

  useEffect(() => { setActiveIndex(0); optionRefs.current = []; }, [query, open]);
  useEffect(() => { if (!open) setQuery(''); }, [open]);
  useEffect(() => {
    const node = optionRefs.current[activeIndex];
    if (node && open) node.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  const close = (restore = true) => {
    setOpen(false);
    setQuery('');
    if (restore) window.requestAnimationFrame(() => triggerRef.current?.focus());
  };
  const choose = (item) => {
    if (!item || disabled.has(item.id)) return;
    if (multiple) {
      const next = selectedIds.includes(item.id) ? selectedIds.filter((entry) => entry !== item.id) : [...selectedIds, item.id];
      onChange?.(next);
    } else {
      onChange?.(item.id);
      close();
    }
  };
  const onSearchKeyDown = (event) => {
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const length = matches.length + (allowEmpty && !multiple ? 1 : 0);
      if (length) setActiveIndex((current) => (current + (event.key === 'ArrowDown' ? 1 : -1) + length) % length);
    } else if (event.key === 'Home' && matches.length) { event.preventDefault(); setActiveIndex(0); }
    else if (event.key === 'End' && matches.length) { event.preventDefault(); setActiveIndex(matches.length - 1); }
    else if (event.key === 'Enter') {
      event.preventDefault();
      const emptyOffset = allowEmpty && !multiple ? 1 : 0;
      if (emptyOffset && activeIndex === 0) { onChange?.(''); close(); return; }
      choose(matches[activeIndex - emptyOffset]);
    }
  };
  const unavailable = !multiple && Boolean(value) && !selected;
  const displayName = multiple
    ? (selectedIds.length ? `${selectedIds.length} đã chọn` : label)
    : (selected ? getName(selected) : unavailable ? `${label} · không khả dụng` : label);

  const popup = open && typeof document !== 'undefined' ? createPortal(<div className="entity-picker-popover" ref={popupRef} style={{ top: position.top, left: position.left, width: position.width, maxHeight: position.maxHeight }}>
    <div className="entity-picker-search-wrap">
      <input ref={searchRef} type="search" role="combobox" aria-label={label} aria-controls={listId} aria-expanded="true" aria-autocomplete="list" aria-activedescendant={allowEmpty && !multiple && activeIndex === 0 ? `${id}-empty` : matches.length ? `${id}-option-${activeIndex - (allowEmpty && !multiple ? 1 : 0)}` : undefined} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={onSearchKeyDown} placeholder={placeholder} />
      <span className="entity-picker-count" aria-live="polite">{items.length ? `${matches.length}${matches.length === limit && items.length > limit ? '+' : ''} / ${items.length}` : '0'}</span>
    </div>
    <div id={listId} className="entity-picker-results" role="listbox" aria-label={label} aria-multiselectable={multiple || undefined}>
      {allowEmpty && !multiple && <div role="option" aria-selected={!value} id={`${id}-empty`} className={`entity-picker-option entity-picker-empty${activeIndex === 0 ? ' is-active' : ''}`} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setActiveIndex(0)} onClick={() => { onChange?.(''); close(); }}>{emptyLabel}</div>}
      {matches.map((item, index) => {
        const offset = allowEmpty && !multiple ? 1 : 0;
        const isSelected = multiple ? selectedIds.includes(item.id) : item.id === value;
        const isDisabled = disabled.has(item.id);
        return <div role="option" aria-selected={isSelected} aria-disabled={isDisabled || undefined} id={`${id}-option-${index}`} ref={(node) => { optionRefs.current[index + offset] = node; }} key={item.id} className={`entity-picker-option${activeIndex === index + offset ? ' is-active' : ''}${isSelected ? ' is-selected' : ''}${isDisabled ? ' is-disabled' : ''}`} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setActiveIndex(index + offset)} onClick={() => choose(item)}>
          <GameAsset entityId={getEntityId(item)} assetId={imageIdOf(item)} alt="" decorative fit={item.artwork ? 'cover' : 'contain'} className={`entity-picker-image${item.artwork ? ' is-portrait' : ''}`} sizes={item.artwork ? '44px' : '40px'} frameRarity={item.rarity} />
          <span className="entity-picker-copy"><strong>{getName(item)}</strong>{getSecondary(item) && <small>{getSecondary(item)}</small>}{getDetail(item) && <span>{getDetail(item)}</span>}</span>
          {isSelected && <span className="entity-picker-check" aria-hidden="true">✓</span>}
        </div>;
      })}
      {!matches.length && <p className="entity-picker-no-results">Không có kết quả. Thử từ khóa khác.</p>}
      {matches.length === limit && items.length > limit && <p className="entity-picker-more">Hiện {limit} kết quả phù hợp nhất; nhập thêm để lọc chính xác hơn.</p>}
    </div>
    {multiple && <div className="entity-picker-footer"><span>{selectedIds.length} đã chọn</span><button type="button" onClick={() => close()}>Xong</button></div>}
  </div>, document.body) : null;

  return <div className={`entity-picker${compact ? ' is-compact' : ''}${className ? ` ${className}` : ''}`}>
    <button ref={triggerRef} type="button" className={`entity-picker-trigger${unavailable ? ' is-unavailable' : ''}`} aria-label={`${label}${selected ? `: ${getName(selected)}` : unavailable ? ': selection unavailable' : ''}`} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined} onClick={() => setOpen((current) => !current)}>
      {selected && <GameAsset entityId={getEntityId(selected)} assetId={imageIdOf(selected)} alt="" decorative fit={selected.artwork ? 'cover' : 'contain'} className={`entity-picker-selected-image${selected.artwork ? ' is-portrait' : ''}`} sizes="44px" frameRarity={selected.rarity} />}
      <span className="entity-picker-trigger-copy"><strong>{displayName}</strong>{selected && getSecondary(selected) && <small>{getSecondary(selected)}</small>}</span>
      <span className="entity-picker-chevron" aria-hidden="true">⌄</span>
    </button>
    {popup}
  </div>;
}
