import { useEffect, useMemo, useState } from 'react';
import GameAsset from './GameAsset.jsx';
import SelectMenu from './SelectMenu.jsx';
import playstyles from '../data/repositories/survivor-playstyles.js';
import { normalizeSearch } from '../lib/search-normalize.js';
import { characterHref } from '../lib/character-domain.js';

const favoriteKey = 'foglog-favorite-survivors';
const recentKey = 'foglog-recent-survivors';

export default function SurvivorRoster({ survivors, totalCount = survivors.length, preview = false }) {
  const [query, setQuery] = useState('');
  const [chapter, setChapter] = useState('');
  const [origin, setOrigin] = useState('');
  const [playstyle, setPlaystyle] = useState('');
  const [sort, setSort] = useState('roster');
  const [favorites, setFavorites] = useState([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(favoriteKey) || '[]');
      if (preview) { setFavorites(Array.isArray(stored) ? stored : []); return; }
      const validIds = new Set(survivors.map((survivor) => survivor.id));
      const valid = Array.isArray(stored) ? stored.filter((id) => validIds.has(id)) : [];
      setFavorites(valid);
      if (valid.length !== (Array.isArray(stored) ? stored.length : 0)) localStorage.setItem(favoriteKey, JSON.stringify(valid));
    } catch { setFavorites([]); }
  }, [survivors, preview]);

  const normalizedQuery = normalizeSearch(query);
  const searchIndex = useMemo(() => new Map(survivors.map((survivor) => [
    survivor.id,
    normalizeSearch(`${survivor.name} ${survivor.localizedName || ''} ${survivor.chapter || ''} ${survivor.uniquePerks.map((perk) => perk.name).join(' ')} ${survivor.playstyles.join(' ')}`),
  ])), [survivors]);
  const chapters = useMemo(() => [...new Set(survivors.map((survivor) => survivor.chapter).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [survivors]);

  const visible = useMemo(() => {
    if (preview) return survivors;
    const matches = survivors.filter((survivor) =>
      searchIndex.get(survivor.id).includes(normalizedQuery)
      && (!chapter || survivor.chapter === chapter)
      && (!origin || survivor.origin === origin)
      && (!playstyle || survivor.playstyles.includes(playstyle))
      && (!favoritesOnly || favorites.includes(survivor.id))
    );
    if (sort === 'name') return matches.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'newest') return matches.sort((a, b) => (b.releaseDate || '').localeCompare(a.releaseDate || '') || b.rosterOrder - a.rosterOrder);
    return matches;
  }, [survivors, searchIndex, normalizedQuery, chapter, origin, playstyle, sort, favoritesOnly, favorites, preview]);

  const toggleFavorite = (survivorId) => {
    const next = favorites.includes(survivorId) ? favorites.filter((id) => id !== survivorId) : [...favorites, survivorId];
    setFavorites(next);
    try { localStorage.setItem(favoriteKey, JSON.stringify(next)); } catch { /* storage may be unavailable */ }
  };

  const markVisited = (survivorId) => {
    try {
      const previous = JSON.parse(localStorage.getItem(recentKey) || '[]');
      const next = [survivorId, ...(Array.isArray(previous) ? previous.filter((id) => id !== survivorId) : [])].slice(0, 8);
      localStorage.setItem(recentKey, JSON.stringify(next));
    } catch { /* navigation should not depend on storage */ }
  };

  const reset = () => { setQuery(''); setChapter(''); setOrigin(''); setPlaystyle(''); setSort('roster'); setFavoritesOnly(false); };

  return <>
    {!preview && <section className="filter-panel" aria-label="Lọc danh sách Survivor">
      <label className="field field-search"><span>Tìm Survivor hoặc perk</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tên, chapter, perk…" /></label>
      <label className="field"><span>Chapter</span><SelectMenu value={chapter} onChange={(event) => setChapter(event.target.value)}><option value="">Tất cả chapter</option>{chapters.map((item) => <option value={item} key={item}>{item}</option>)}</SelectMenu></label>
      <label className="field"><span>Nguồn gốc</span><SelectMenu value={origin} onChange={(event) => setOrigin(event.target.value)}><option value="">Tất cả</option><option value="original">Original</option><option value="licensed">Licensed</option></SelectMenu></label>
      <label className="field"><span>Phân loại biên tập từ unique Perks</span><SelectMenu value={playstyle} onChange={(event) => setPlaystyle(event.target.value)}><option value="">Tất cả lối chơi</option>{playstyles.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</SelectMenu></label>
      <label className="field"><span>Sắp xếp</span><SelectMenu value={sort} onChange={(event) => setSort(event.target.value)}><option value="roster">Thứ tự ra mắt</option><option value="newest">Mới nhất</option><option value="name">Tên A–Z</option></SelectMenu></label>
    </section>}
    <div className="results-line"><p><strong>{visible.length} / {totalCount}</strong> Survivor {preview ? 'nổi bật · xem roster đầy đủ để lọc và sắp xếp' : 'trong kho · gồm nhân vật chỉ còn khả dụng với tài khoản đã sở hữu'}</p>{!preview && <div className="roster-actions"><button type="button" className={`text-button favorite-filter${favoritesOnly ? ' is-active' : ''}`} onClick={() => setFavoritesOnly((value) => !value)} aria-pressed={favoritesOnly}>Của tôi ({favorites.length})</button><button type="button" className="text-button" onClick={reset}>Đặt lại</button></div>}</div>
    <div className="roster-grid survivor-roster-grid">
      {visible.map((survivor) => <article className="roster-card survivor-roster-card" key={survivor.id} data-audio-hover="ui.hover">
        <a href={characterHref(survivor)} className="roster-card-main" aria-label={`Mở hồ sơ ${survivor.name}`} data-audio-event="ui.click" onClick={() => markVisited(survivor.id)}>
          {survivor.artwork?.assetId
            ? <GameAsset assetId={survivor.artwork.assetId} alt={`${survivor.name} — portrait`} fit="contain" className="roster-card-portrait" sizes="(max-width: 600px) 48vw, (max-width: 1000px) 32vw, 250px" />
            : <div className="survivor-art-pending" aria-label={`${survivor.name}: không có ảnh chân dung khớp trong bộ DBD local đã cung cấp`}><span className="survivor-art-mark" aria-hidden="true">///</span><small>ẢNH LOCAL<br/>KHÔNG CÓ</small></div>}
          <div className="roster-card-copy"><p className="eyebrow">{survivor.chapter}</p><h2>{survivor.name}</h2></div>
        </a>
        <div className="roster-card-meta"><span className={`detail-tag origin-${survivor.origin}`}>{survivor.origin === 'original' ? 'Original' : 'Licensed'}</span>{survivor.availability === 'retired-owner-only' && <span className="survivor-retired-tag">Legacy · chủ sở hữu</span>}</div>
        <div className="tag-list">{survivor.playstyles.slice(0, 3).map((id) => <span key={id} title="Phân loại biên tập dựa trên unique Perks; không phải năng lực bẩm sinh">{playstyles.find((item) => item.id === id)?.name || id}</span>)}</div>
        <div className="roster-card-actions"><button className={`favorite-button${favorites.includes(survivor.id) ? ' is-favorite' : ''}`} type="button" aria-label={`${favorites.includes(survivor.id) ? 'Bỏ khỏi' : 'Thêm vào'} Survivor yêu thích: ${survivor.name}`} aria-pressed={favorites.includes(survivor.id)} onClick={() => toggleFavorite(survivor.id)} data-audio-event="ui.toggle">{favorites.includes(survivor.id) ? '♥' : '♡'}</button><a className="card-arrow" href={characterHref(survivor)} onClick={() => markVisited(survivor.id)} data-audio-event="ui.click">Hồ sơ chi tiết <span aria-hidden="true">↗</span></a></div>
      </article>)}
    </div>
    {!visible.length && <div className="empty-state"><span className="scratch-mark">///</span><h2>Không có hồ sơ khớp bộ lọc.</h2><p>Thử từ khóa hoặc bộ lọc khác.</p></div>}
  </>;
}
