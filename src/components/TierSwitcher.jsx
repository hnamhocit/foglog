import { useEffect, useMemo, useState } from 'react';
import GameAsset from './GameAsset.jsx';
import { normalizeSearch } from '../lib/search-normalize.js';
import { defaultTierBoards, loadTierBoards, serializeTierBoards, TIER_BOARD_STORAGE_KEY } from '../lib/tier-board-state.js';

const TIERS = ['S', 'A', 'B', 'C', 'D'];
const editorialRanks = (ranking) => defaultTierBoards(ranking).meta;

export default function TierSwitcher({ killers, ranking, sourceRefs = [] }) {
  const defaults = useMemo(() => editorialRanks(ranking), [ranking]);
  const defaultOrder = useMemo(() => ranking.placements.map((entry) => entry.killerId), [ranking]);
  const [mode, setMode] = useState('meta');
  const [boards, setBoards] = useState(() => ({ meta: defaults, lore: {}, metaOrder: defaultOrder, loreOrder: [] }));
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [draggingId, setDraggingId] = useState('');
  const [dropTarget, setDropTarget] = useState(null);
  const [shareText, setShareText] = useState('');

  useEffect(() => {
    let saved = null;
    try { saved = localStorage.getItem(TIER_BOARD_STORAGE_KEY); } catch { /* storage is optional */ }
    setBoards(loadTierBoards(saved, killers, ranking));
  }, [killers, ranking]);
  const keyForOrder = mode === 'meta' ? 'metaOrder' : 'loreOrder';
  const currentRanks = boards[mode] || {};
  const order = boards[keyForOrder] || [];
  const normalizedQuery = normalizeSearch(query);
  const filteredKillers = useMemo(() => killers.filter((killer) => normalizeSearch(`${killer.name} ${killer.localizedName || ''}`).includes(normalizedQuery)), [killers, normalizedQuery]);
  const unranked = useMemo(() => filteredKillers.filter((killer) => !currentRanks[killer.id]), [filteredKillers, currentRanks]);
  const rankedCount = Object.keys(currentRanks).length;
  const title = mode === 'meta' ? 'Gameplay · Patch 10.3.0' : 'Lore · bảng cá nhân';
  const criteria = mode === 'meta'
    ? 'Mặc định chép các hạng trong ảnh Patch 10.3.0 bạn cung cấp. Đây không phải FOGLOG tự chấm; tier sức mạnh cũng không đồng nghĩa với độ dễ thao tác.'
    : 'Bảng lore dành riêng cho diễn giải cá nhân về mối đe dọa và năng lực được thể hiện trong nguồn truyện. FOGLOG chưa gán thứ hạng lore mặc định.';

  const updateRank = (id, tier) => {
    setBoards((old) => {
      const nextRank = { ...old[mode] };
      if (tier) nextRank[id] = tier; else delete nextRank[id];
      const orderKey = mode === 'meta' ? 'metaOrder' : 'loreOrder';
      const nextOrder = old[orderKey].includes(id) ? old[orderKey] : [...old[orderKey], id];
      return { ...old, [mode]: nextRank, [orderKey]: nextOrder };
    });
    setStatus('Có thay đổi chưa lưu.');
  };
  const moveWithin = (id, direction) => setBoards((old) => {
    const key = mode === 'meta' ? 'metaOrder' : 'loreOrder';
    const ids = old[key].filter((entry) => old[mode][entry]);
    const rank = old[mode][id];
    const sameTierIds = ids.filter((entry) => old[mode][entry] === rank);
    const index = sameTierIds.indexOf(id);
    const target = Math.max(0, Math.min(sameTierIds.length - 1, index + direction));
    if (index < 0 || index === target) return old;
    [sameTierIds[index], sameTierIds[target]] = [sameTierIds[target], sameTierIds[index]];
    let cursor = 0;
    return { ...old, [key]: ids.map((entry) => old[mode][entry] === rank ? sameTierIds[cursor++] : entry) };
  });
  const dropOnTier = (id, tier, beforeId = '') => {
    setBoards((old) => {
      const nextRank = { ...old[mode], [id]: tier };
      const key = mode === 'meta' ? 'metaOrder' : 'loreOrder';
      const ids = old[key].filter((entry) => entry !== id && nextRank[entry]);
      const insertAt = beforeId ? ids.indexOf(beforeId) : ids.reduce((last, entry, index) => nextRank[entry] === tier ? index + 1 : last, ids.length);
      ids.splice(insertAt < 0 ? ids.length : insertAt, 0, id);
      return { ...old, [mode]: nextRank, [key]: ids };
    });
    setStatus('Có thay đổi chưa lưu.');
  };
  const handleBoardKeyDown = (event, id, tier) => {
    if (!event.altKey) return;
    const tierIndex = TIERS.indexOf(tier);
    if (event.shiftKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      moveWithin(id, event.key === 'ArrowUp' ? -1 : 1);
      setStatus('Có thay đổi chưa lưu.');
    } else if (event.key === 'ArrowUp' && tierIndex > 0) {
      event.preventDefault();
      updateRank(id, TIERS[tierIndex - 1]);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      updateRank(id, tierIndex < TIERS.length - 1 ? TIERS[tierIndex + 1] : '');
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      updateRank(id, '');
    }
  };
  const handleUnrankedKeyDown = (event, id) => {
    if (!event.altKey || !/^[1-5]$/.test(event.key)) return;
    event.preventDefault();
    updateRank(id, TIERS[Number(event.key) - 1]);
  };
  const markDropTarget = (next) => setDropTarget((current) => current?.tier === next.tier && current?.beforeId === next.beforeId ? current : next);
  const clearDropTarget = (matches) => setDropTarget((current) => current && matches(current) ? null : current);
  const persist = () => {
    try {
      localStorage.setItem(TIER_BOARD_STORAGE_KEY, serializeTierBoards(boards));
      setStatus('Đã lưu bảng cá nhân trên thiết bị này.');
    } catch { setStatus('Trình duyệt không cho phép lưu bảng.'); }
  };
  const reset = () => {
    setBoards((old) => ({ ...old, [mode]: mode === 'meta' ? defaults : {}, [keyForOrder]: mode === 'meta' ? defaultOrder : [] }));
    setStatus('Bảng đã khôi phục về mốc biên tập. Nhấn Lưu bảng để giữ thay đổi.');
  };
  const clear = () => {
    setBoards((old) => ({ ...old, [mode]: {}, [keyForOrder]: [] }));
    setStatus('Đã làm trống bảng. Nhấn Lưu bảng để giữ thay đổi.');
  };
  const share = async () => {
    const body = TIERS.map((tier) => `${tier}: ${killers.filter((killer) => currentRanks[killer.id] === tier).map((killer) => killer.name).join(', ') || '—'}`).join('\n');
    const content = `FOGLOG · ${mode === 'meta' ? 'Gameplay' : 'Lore'} ranking\n${body}`;
    try { await navigator.clipboard.writeText(content); setShareText('Đã copy bảng xếp hạng.'); }
    catch { setShareText(content); }
  };

  return <>
    <div className="tier-controls">
      <div className="tier-switch" role="tablist" aria-label="Chọn bảng xếp hạng cá nhân">
        <button className={mode === 'meta' ? 'is-active' : ''} type="button" role="tab" aria-selected={mode === 'meta'} onClick={() => setMode('meta')}>Gameplay</button>
        <button className={mode === 'lore' ? 'is-active' : ''} type="button" role="tab" aria-selected={mode === 'lore'} onClick={() => setMode('lore')}>Lore</button>
      </div>
      <label className="tier-search"><span className="sr-only">Tìm Killer</span><input type="search" placeholder="Lọc Killer…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
    </div>
    <div className="tier-workspace">
      <div className="tier-workspace-heading"><div><p className="eyebrow">PERSONAL BOARD / {mode.toUpperCase()}</p><h2>{title}</h2><p>{rankedCount}/{killers.length} Killer đã xếp · bảng cá nhân được lưu trên thiết bị.</p></div>
        <div className="tier-actions"><button className="button button-primary" type="button" onClick={persist}>Lưu bảng</button><button className="button button-secondary" type="button" onClick={reset}>Reset to Default</button><button className="button button-secondary" type="button" onClick={clear}>Clear Board</button><button className="button button-secondary" type="button" onClick={share}>Share Ranking</button></div>
      </div>
      <p className="tier-criteria">{criteria}</p>
      {mode === 'meta' && <div className="tier-sources"><span>Mốc mặc định: ảnh tier list do bạn cung cấp · Patch 10.3.0</span>{sourceRefs.map((source) => <a key={source.id} href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a>)}</div>}
      {mode === 'lore' && <p className="tier-reference-note">Lore ranking không có giá trị mặc định; hãy xếp theo nguồn truyện đã đọc. Bảng gameplay phía trên giữ nguyên riêng biệt.</p>}
      <div className="tier-board" aria-label={`${title} board`}>
        {TIERS.map((tier) => {
          const entries = filteredKillers.filter((killer) => currentRanks[killer.id] === tier).sort((a, b) => {
            const ai = order.indexOf(a.id), bi = order.indexOf(b.id);
            return (ai < 0 ? Number.MAX_SAFE_INTEGER : ai) - (bi < 0 ? Number.MAX_SAFE_INTEGER : bi) || a.name.localeCompare(b.name);
          });
          return <section className={`tier-board-row tier-board-${tier.toLowerCase()}${dropTarget?.tier === tier && !dropTarget.beforeId ? ' is-drop-append' : ''}`} key={tier} onDragOver={(event) => { event.preventDefault(); markDropTarget({ tier, beforeId: '' }); }} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) clearDropTarget((target) => target.tier === tier && !target.beforeId); }} onDrop={(event) => { event.preventDefault(); const id = event.dataTransfer.getData('text/plain') || draggingId; if (id) dropOnTier(id, tier); setDraggingId(''); setDropTarget(null); }} aria-label={`Tier ${tier}`}>
            <div className="tier-board-label"><strong>{tier}</strong><span>{entries.length}</span></div>
            <div className={`tier-board-entries${dropTarget?.tier === tier && !dropTarget.beforeId ? ' is-drop-append' : ''}`}>{entries.map((killer) => {
              const isDropTarget = dropTarget?.tier === tier && dropTarget.beforeId === killer.id;
              return <article className={`tier-killer-token${draggingId === killer.id ? ' is-dragging' : ''}${isDropTarget ? ' is-drop-target' : ''}`} key={killer.id} role="group" draggable tabIndex={0} aria-label={`${killer.name}, Tier ${tier}. Dùng Alt và mũi tên lên hoặc xuống để đổi tier; Shift thêm để đổi thứ tự; Alt+Delete để bỏ xếp.`} onKeyDown={(event) => handleBoardKeyDown(event, killer.id, tier)} onDragStart={(event) => { setDraggingId(killer.id); setDropTarget(null); event.dataTransfer.setData('text/plain', killer.id); event.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => { setDraggingId(''); setDropTarget(null); }} onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); if (draggingId && draggingId !== killer.id) markDropTarget({ tier, beforeId: killer.id }); }} onDragLeave={(event) => { event.stopPropagation(); if (!event.currentTarget.contains(event.relatedTarget)) clearDropTarget((target) => target.tier === tier && target.beforeId === killer.id); }} onDrop={(event) => { event.preventDefault(); event.stopPropagation(); const id = event.dataTransfer.getData('text/plain') || draggingId; if (id && id !== killer.id) dropOnTier(id, tier, killer.id); setDraggingId(''); setDropTarget(null); }}>
                <a href={`/killers/${killer.slug}/`} aria-label={`Mở hồ sơ ${killer.name}`}><GameAsset entityId={killer.id} assetId={killer.artwork?.assetId} alt={`${killer.name} portrait`} decorative fit="cover" className="tier-killer-portrait" sizes="64px" /><strong>{killer.name.replace(/^The /, '')}</strong></a>
              </article>;
            })}{!entries.length && <p className="tier-board-empty">Thả Killer vào đây</p>}</div>
          </section>;
        })}
        <section className={`tier-board-row tier-board-unranked${dropTarget?.tier === 'unranked' ? ' is-drop-append' : ''}`} onDragOver={(event) => { event.preventDefault(); markDropTarget({ tier: 'unranked', beforeId: '' }); }} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) clearDropTarget((target) => target.tier === 'unranked'); }} onDrop={(event) => { event.preventDefault(); const id = event.dataTransfer.getData('text/plain') || draggingId; if (id) updateRank(id, ''); setDraggingId(''); setDropTarget(null); }} aria-label="Chưa xếp">
          <div className="tier-board-label"><strong>—</strong><span>{unranked.length}</span></div><div className={`tier-board-entries${dropTarget?.tier === 'unranked' ? ' is-drop-append' : ''}`}>{unranked.map((killer) => <article className="tier-killer-token" key={killer.id} role="group" draggable tabIndex={0} aria-label={`${killer.name}, chưa xếp. Dùng Alt+1 đến Alt+5 để xếp vào tier.`} onKeyDown={(event) => handleUnrankedKeyDown(event, killer.id)} onDragStart={(event) => { setDraggingId(killer.id); setDropTarget(null); event.dataTransfer.setData('text/plain', killer.id); }} onDragEnd={() => { setDraggingId(''); setDropTarget(null); }}><a href={`/killers/${killer.slug}/`}><GameAsset entityId={killer.id} assetId={killer.artwork?.assetId} alt={`${killer.name} portrait`} decorative fit="cover" className="tier-killer-portrait" sizes="64px" /><strong>{killer.name.replace(/^The /, '')}</strong></a></article>)}{!unranked.length && <p className="tier-board-empty">Không còn Killer chưa xếp trong kết quả lọc.</p>}</div>
        </section>
      </div>
      <p className="tier-save-status" role="status" aria-live="polite">{status || 'Kéo thả để đổi tier hoặc thứ tự. Bàn phím: focus Killer, Alt+↑/↓ đổi tier; Shift+Alt+↑/↓ đổi thứ tự. Các thay đổi chỉ áp dụng cho bảng cá nhân.'}</p>
      {shareText && <pre className="tier-share-output" role="status">{shareText}</pre>}
    </div>
  </>;
}
