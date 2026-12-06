import { useEffect, useMemo, useRef, useState } from 'react';
import { playFoglogAudioEvent } from '../audio/audio-manager.js';
import { normalizeSearch } from '../lib/search-normalize.js';

function matchScore(needle, haystack, title) {
  if (!needle) return 0;
  if (title === needle) return 0;
  if (title.startsWith(needle)) return 1;
  if (haystack.includes(needle)) return 2;
  let cursor = 0;
  let gaps = 0;
  for (const char of needle.replaceAll(' ', '')) {
    const next = haystack.indexOf(char, cursor);
    if (next < 0) return null;
    gaps += next - cursor;
    cursor = next + 1;
  }
  return 3 + gaps;
}
function findTopMatches(entry, term) {
  const best = [];
  let matchCount = 0;
  const compare = (left, right) => left.score - right.score || left.label.localeCompare(right.label);

  for (const item of entry.items) {
    const score = matchScore(term, item.normalizedSearch, item.normalizedTitle);
    if (score === null) continue;
    matchCount += 1;
    const worst = best[best.length - 1];
    if (best.length === entry.limit && (score > worst.score || (score === worst.score && item.label.localeCompare(worst.label) >= 0))) continue;
    const result = { ...item, score };
    let low = 0;
    let high = best.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (compare(result, best[middle]) < 0) high = middle;
      else low = middle + 1;
    }
    if (low < entry.limit) {
      best.splice(low, 0, result);
      if (best.length > entry.limit) best.pop();
    }
  }

  return { title: entry.title, items: best, hasMore: matchCount > entry.limit, moreHref: entry.moreHref };
}
const safeList = (key) => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(value) ? value : [];
  } catch { return []; }
};
function SearchResultIcon({ url, fallback }) {
  return <span className="search-result-icon">
    {url && <img src={url} width="64" height="64" alt="" loading="lazy" decoding="async" onError={(event) => {
      event.currentTarget.hidden = true;
      const placeholder = event.currentTarget.parentElement?.querySelector('[data-search-fallback]');
      if (placeholder) placeholder.hidden = false;
    }} />}
    <span data-search-fallback hidden={Boolean(url)} aria-hidden="true">{fallback}</span>
  </span>;
}

export default function GlobalSearchDialog({ open, copy, onClose }) {
  const [query, setQuery] = useState('');
  const [activeResult, setActiveResult] = useState(0);
  const [recentSearches, setRecentSearches] = useState([]);
  const [recentKillerIds, setRecentKillerIds] = useState([]);
  const [searchIndex, setSearchIndex] = useState(null);
  const [searchIndexError, setSearchIndexError] = useState(false);
  const inputRef = useRef(null);
  const term = normalizeSearch(query);

  useEffect(() => {
    if (!open || searchIndex) return undefined;
    let active = true;
    setSearchIndexError(false);
    fetch('/search-index.json')
      .then((response) => {
        if (!response.ok) throw new Error(`Search index request failed: ${response.status}`);
        return response.json();
      })
      .then((data) => { if (active) { setSearchIndex(data.groups || []); setSearchIndexError(false); } })
      .catch(() => { if (active) setSearchIndexError(true); });
    return () => { active = false; };
  }, [open, searchIndex]);

  const killersById = useMemo(() => new Map((searchIndex?.find((group) => group.title === 'Killer')?.items || []).map((item) => [item.id, item])), [searchIndex]);
  const groups = useMemo(() => term && searchIndex ? searchIndex.map((entry) => findTopMatches(entry, term))
    .filter((entry) => entry.items.length)
    .sort((a, b) => a.items[0].score - b.items[0].score) : [], [searchIndex, term]);
  const flattenedResults = useMemo(() => groups.flatMap((group) => group.items), [groups]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    setRecentSearches(safeList('foglog-recent-searches').slice(0, 5));
    setRecentKillerIds(safeList('foglog-recent-killers').slice(0, 5));
  }, [open]);
  useEffect(() => setActiveResult(0), [term]);
  useEffect(() => {
    if (!open) return undefined;
    const keydown = (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveResult((index) => flattenedResults.length ? (index + (event.key === 'ArrowDown' ? 1 : flattenedResults.length - 1)) % flattenedResults.length : 0);
      } else if (event.key === 'Enter' && flattenedResults.length) {
        event.preventDefault();
        document.querySelector('.search-result-link.is-active')?.click();
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [open, flattenedResults.length]);

  if (!open) return null;
  const openSearchResult = (item) => {
    const value = query.trim();
    const next = [value, ...recentSearches.filter((entry) => entry !== value)].filter(Boolean).slice(0, 5);
    try { localStorage.setItem('foglog-recent-searches', JSON.stringify(next)); } catch { /* storage is optional */ }
    playFoglogAudioEvent('ui.click');
    window.location.assign(item.href);
  };
  const recentKillers = recentKillerIds.map((id) => killersById.get(id)).filter(Boolean);

  return <div className="search-backdrop" id="global-search-panel" onMouseDown={(event) => { if (event.target === event.currentTarget) { playFoglogAudioEvent('modal.close', event.nativeEvent); onClose(); } }}>
    <section className="global-search-dialog" role="dialog" aria-modal="true" aria-labelledby="global-search-label">
      <label id="global-search-label" htmlFor="global-search">{copy.searchLabel}</label>
      <div className="global-search-input"><span aria-hidden="true">⌕</span><input ref={inputRef} id="global-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={copy.searchPlaceholder} aria-activedescendant={flattenedResults[activeResult] ? `search-result-${activeResult}` : undefined} /><button type="button" onClick={(event) => { playFoglogAudioEvent('modal.close', event.nativeEvent); onClose(); }} aria-label="Đóng tìm kiếm" data-audio-silent>Esc</button></div>
      {term && <div className="search-results" role="listbox" aria-label="Kết quả tìm kiếm" aria-live="polite">
        {!searchIndex && !searchIndexError ? <p>Đang tải chỉ mục tìm kiếm…</p>
          : searchIndexError ? <p>Không tải được chỉ mục tìm kiếm. Hãy đóng và mở lại hộp tìm kiếm.</p>
            : groups.length ? groups.map((group) => (
              <section role="group" aria-label={group.title} key={group.title}>
                <h3>{group.title}</h3>
                {group.items.map((item) => {
                  const index = flattenedResults.indexOf(item);
                  return (
                    <a id={`search-result-${index}`} role="option" aria-selected={index === activeResult} className={`search-result-link${index === activeResult ? ' is-active' : ''}`} href={item.href} key={item.href + item.label} onMouseEnter={() => setActiveResult(index)} onClick={(event) => { event.preventDefault(); openSearchResult(item); }} data-audio-silent>
                      <SearchResultIcon url={item.assetUrl} fallback={item.type.slice(0, 1)} />
                      <span className="search-result-copy"><strong>{item.label}</strong><small>{item.description}</small></span>
                      <span className="search-result-type">{item.type}</span>
                      <span className="search-result-arrow" aria-hidden="true">↗</span>
                    </a>
                  );
                })}
                {group.hasMore && <a className="search-see-all" href={group.moreHref}>Mở trang {group.title} để xem thêm kết quả ↗</a>}
              </section>
            )) : <p>Không tìm thấy kết quả phù hợp.</p>}
      </div>}
      {!term && <div className="search-recent">
        <p className="search-help">Tìm theo tên Killer, tên thật, perk, add-on, power hoặc biệt danh tiếng Việt.</p>
        {recentSearches.length > 0 && <section><h3>Tìm gần đây</h3>{recentSearches.map((value) => <button type="button" key={value} onClick={() => setQuery(value)}>{value}</button>)}</section>}
        {recentKillers.length > 0 && <section>
          <h3>Hồ sơ vừa xem</h3>
          {recentKillers.map((killer) => <a href={killer.href} key={killer.id} onClick={(event) => { event.preventDefault(); openSearchResult({ href: killer.href }); }}><SearchResultIcon url={killer.assetUrl} fallback="K" /><span>{killer.label}</span></a>)}
        </section>}
      </div>}
    </section>
  </div>;
}
