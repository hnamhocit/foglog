import { useEffect, useMemo, useState } from 'react';
import GameAsset from './GameAsset.jsx';
import SelectMenu from './SelectMenu.jsx';
import archetypes from '../data/repositories/archetypes.js';
import { normalizeSearch } from '../lib/search-normalize.js';

const difficultyLabel = (value) => ({ Easy: 'Dễ', Moderate: 'Trung bình', Hard: 'Khó', 'Very Hard': 'Rất khó' }[value] || 'Chưa xác minh');

export default function KillerRoster({ killers, totalCount = killers.length, preview = false }) {
  const [query, setQuery] = useState(''); const [difficulty, setDifficulty] = useState(''); const [origin, setOrigin] = useState(''); const [style, setStyle] = useState(''); const [sort, setSort] = useState('roster'); const [favorites, setFavorites] = useState([]); const [favoritesOnly, setFavoritesOnly] = useState(false);
  useEffect(() => {
    if (preview) return;
    const validIds = new Set(killers.map((killer) => killer.id));
    try {
      const stored = JSON.parse(localStorage.getItem('foglog-favorite-killers') || '[]');
      const valid = Array.isArray(stored) ? stored.filter((id) => validIds.has(id)) : [];
      setFavorites(valid);
      if (valid.length !== (Array.isArray(stored) ? stored.length : 0)) localStorage.setItem('foglog-favorite-killers', JSON.stringify(valid));
    } catch { setFavorites([]); }
  }, [killers, preview]);
  const searchIndex = useMemo(() => new Map(killers.map((killer) => [killer.id, normalizeSearch(`${killer.name} ${killer.localizedName || ''} ${killer.realName || ''} ${killer.powerName || ''} ${killer.chapter || ''}`)])), [killers]);
  const normalizedQuery = normalizeSearch(query);
  const visible = useMemo(() => {
    const matches = killers.filter((killer) => searchIndex.get(killer.id).includes(normalizedQuery) && (!difficulty || killer.difficulty === difficulty) && (!origin || killer.origin === origin) && (!style || killer.archetypes.includes(style)) && (!favoritesOnly || favorites.includes(killer.id)));
    if (sort === 'name') return matches.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'difficulty') return matches.sort((a, b) => (a.difficulty || 'zz').localeCompare(b.difficulty || 'zz') || a.name.localeCompare(b.name));
    return matches;
  }, [killers, searchIndex, normalizedQuery, difficulty, origin, style, sort, favoritesOnly, favorites]);
  const reset = () => { setQuery(''); setDifficulty(''); setOrigin(''); setStyle(''); setSort('roster'); setFavoritesOnly(false); };
  const toggleFavorite = (killerId) => {
    const next = favorites.includes(killerId) ? favorites.filter((id) => id !== killerId) : [...favorites, killerId];
    setFavorites(next);
    try { localStorage.setItem('foglog-favorite-killers', JSON.stringify(next)); } catch { /* storage may be unavailable */ }
  };
  const markVisited = (killerId) => {
    try {
      const previous = JSON.parse(localStorage.getItem('foglog-recent-killers') || '[]');
      const next = [killerId, ...(Array.isArray(previous) ? previous.filter((id) => id !== killerId) : [])].slice(0, 8);
      localStorage.setItem('foglog-recent-killers', JSON.stringify(next));
    } catch { /* navigation should not depend on storage */ }
  };

  return <>
    {!preview && <section className="filter-panel" aria-label="Lọc danh sách Killer">
      <label className="field field-search"><span>Tìm hồ sơ</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tên, biệt danh, power…" /></label>
      <label className="field"><span>Độ khó chính thức</span><SelectMenu value={difficulty} onChange={(event) => setDifficulty(event.target.value)}><option value="">Tất cả / chưa xác minh</option>{['Easy','Moderate','Hard','Very Hard'].map((item) => <option value={item} key={item}>{difficultyLabel(item)}</option>)}</SelectMenu></label>
      <label className="field"><span>Nguồn gốc</span><SelectMenu value={origin} onChange={(event) => setOrigin(event.target.value)}><option value="">Tất cả</option><option value="original">Original</option><option value="licensed">Licensed</option></SelectMenu></label>
      <label className="field"><span>Phân loại lối chơi</span><SelectMenu value={style} onChange={(event) => setStyle(event.target.value)}><option value="">Tất cả</option>{archetypes.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</SelectMenu></label>
      <label className="field"><span>Sắp xếp</span><SelectMenu value={sort} onChange={(event) => setSort(event.target.value)}><option value="roster">Thứ tự roster</option><option value="name">Tên A–Z</option><option value="difficulty">Độ khó</option></SelectMenu></label>
      </section>}
    <div className="results-line"><p><strong>{preview ? `Đang xem ${visible.length} / ${totalCount}` : `${visible.length} / ${killers.length}`}</strong> Killer {preview ? `trong bản xem trước · toàn bộ roster có ${totalCount} hồ sơ` : 'trong roster · độ khó chính thức chỉ lọc hồ sơ đã xác minh'}</p>{!preview && <div className="roster-actions"><button type="button" className={`text-button favorite-filter${favoritesOnly ? ' is-active' : ''}`} onClick={() => setFavoritesOnly((value) => !value)} aria-pressed={favoritesOnly}>Của tôi ({favorites.length})</button><button type="button" className="text-button" onClick={reset}>Đặt lại</button></div>}</div>
    <div className="roster-grid">{visible.map((killer) => <article className="roster-card" key={killer.id} data-audio-hover="killer.hover">
      <a href={`/killers/${killer.slug}/`} className="roster-card-main" aria-label={`Mở hồ sơ ${killer.name}`} data-audio-event="killer.select" onClick={() => markVisited(killer.id)}>
        <GameAsset assetId={killer.backgroundAssetId} decorative fit="cover" className="roster-card-bg" />
        <GameAsset assetId={killer.artwork?.assetId} alt={`${killer.name} — ${killer.localizedName || 'Killer portrait'}`} fit="contain" className="roster-card-portrait" sizes="(max-width: 600px) 48vw, (max-width: 1000px) 32vw, 250px" />
        <div className="roster-card-copy"><p className="eyebrow">{killer.localizedName || 'Killer'}</p><h2>{killer.name}</h2></div>
      </a>
      <div className="roster-card-meta"><span className={`difficulty difficulty-${killer.difficulty || 'unknown'}`}>{difficultyLabel(killer.difficulty)}</span><span className="power-label">{killer.powerName || 'Power chưa xác minh'}</span>{!preview && killer.artwork?.sourceType === 'user-provided-local' && <span className="asset-rights-inline" title={killer.artwork.sourceNote}>Ảnh local · nguồn gốc chưa xác minh</span>}{!preview && killer.artwork?.status === 'rights-blocked' && killer.artwork?.sourceType !== 'silhouette' && <span className="asset-rights-inline" title={killer.artwork.blocker}>Artwork cần clearance</span>}</div>
      <div className="tag-list">{killer.archetypes.slice(0, 3).map((id) => <span key={id} title="Phân loại biên tập FOGLOG">{archetypes.find((item) => item.id === id)?.name || id}</span>)}</div>
      <div className="roster-card-actions">{!preview && <button className={`favorite-button${favorites.includes(killer.id) ? ' is-favorite' : ''}`} type="button" aria-label={`${favorites.includes(killer.id) ? 'Bỏ khỏi' : 'Thêm vào'} Killer yêu thích: ${killer.name}`} aria-pressed={favorites.includes(killer.id)} onClick={() => toggleFavorite(killer.id)} data-audio-event="ui.toggle">{favorites.includes(killer.id) ? '♥' : '♡'}</button>}<a className="card-arrow" href={`/killers/${killer.slug}/`} onClick={() => markVisited(killer.id)} data-audio-event="killer.select">Hồ sơ chi tiết <span aria-hidden="true">↗</span></a></div>
    </article>)}</div>
    {!visible.length && <div className="empty-state"><span className="scratch-mark">///</span><h2>Không có hồ sơ khớp bộ lọc.</h2><p>Thử từ khóa hoặc bộ lọc khác.</p></div>}
  </>;
}
