import { useMemo, useState } from 'react';
import PerkCard from './PerkCard.jsx';
import SelectMenu from './SelectMenu.jsx';
import EntityPicker from './EntityPicker.jsx';
import functionalIcons from '../data/repositories/functional-icons.js';
import { perkCategoryLabels } from '../lib/perk-detail-labels.js';
import { normalizeSearch } from '../lib/search-normalize.js';
import { getPerkRole } from '../lib/perk-role.js';
import killers from '../data/repositories/killers.js';
import survivorsData from '../data/repositories/survivors.js';
import GameAsset from './GameAsset.jsx';
export default function PerkBrowser({ perks }) {
  const availableCategories = useMemo(() => [...new Set(perks.flatMap((perk) => perk.categories || []))].sort(), [perks]);
  const [query, setQuery] = useState(''); const [category, setCategory] = useState(''); const [owner, setOwner] = useState(''); const [role, setRole] = useState('all');
  const [limit, setLimit] = useState(48); const [viewMode, setViewMode] = useState('detail');
  const ownerName = (perk) => perk.sourceSurvivor || perk.sourceKiller || (perk.ownerType === 'general' ? 'General Pool' : 'General');
  const perkRole = getPerkRole;
  const originLabel = (perk) => perk.ownerType === 'general' || perk.role === 'general' ? 'Pool chung' : `Ra mắt cùng ${ownerName(perk)}`;
  const owners = useMemo(() => [...new Set(perks.map(ownerName))].sort(), [perks]);
  const ownerItems = useMemo(() => owners.map((name) => {
    const character = [...killers, ...survivorsData.records].find((item) => item.name === name);
    return { id: name, name, entityId: character?.id, localizedName: character?.localizedName, artwork: character?.artwork, assetId: character?.artwork?.assetId, summary: name.includes('General') ? 'General Perk pool' : '' };
  }), [owners]);
  const searchIndex = useMemo(() => new Map(perks.map((perk) => [perk.id, normalizeSearch(`${perk.name} ${(perk.aliases || []).join(' ')} ${(perk.historicalNames || []).join(' ')} ${perk.localizedName || ''} ${perk.summary || ''} ${perk.sourceKiller || ''} ${perk.sourceSurvivor || ''}`)])), [perks]);
  const mediaIconCount = useMemo(() => perks.filter((perk) => perk.assetId).length, [perks]);
  const fallbackCount = useMemo(() => perks.filter((perk) => !perk.assetId && functionalIcons.entityIcons[perk.id]).length, [perks]);
  const verifiedCount = useMemo(() => perks.filter((perk) => perk.detailsStatus === 'verified').length, [perks]);
  const pendingCount = useMemo(() => perks.filter((perk) => perk.detailsStatus === 'mechanics-pending').length, [perks]);
  const normalizedQuery = normalizeSearch(query);
  const visible = useMemo(() => perks.filter((perk) => searchIndex.get(perk.id).includes(normalizedQuery) && (!category || (perk.categories || []).includes(category)) && (!owner || ownerName(perk) === owner) && (role === 'all' || perkRole(perk) === role)), [perks, searchIndex, normalizedQuery, category, owner, role]);
  const rendered = visible.slice(0, limit);
  return <>
    <section className="filter-panel"><label className="field field-search"><span>Tìm Perk</span><input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setLimit(48); }} placeholder="Tên, hiệu ứng, nhân vật sở hữu…" /></label><label className="field"><span>Vai trò</span><SelectMenu value={role} onChange={(event) => { setRole(event.target.value); setLimit(48); }}><option value="all">Killer + Survivor</option><option value="killer">Killer</option><option value="survivor">Survivor</option></SelectMenu></label><label className="field"><span>Nhóm hiệu ứng</span><SelectMenu value={category} onChange={(event) => { setCategory(event.target.value); setLimit(48); }}><option value="">Tất cả nhóm</option>{availableCategories.map((item) => <option value={item} key={item}>{perkCategoryLabels[item] || 'Khác'}</option>)}</SelectMenu></label><div className="field"><span>Nhân vật / nhóm sở hữu</span><EntityPicker items={ownerItems} value={owner} onChange={(value) => { setOwner(value); setLimit(48); }} label="Tìm nhân vật hoặc nhóm sở hữu" placeholder="Tên nhân vật EN / VI…" allowEmpty emptyLabel="Tất cả" compact /></div></section>
    <div className="results-line"><p><strong>{visible.length}</strong> / {perks.length} hồ sơ Perk · {mediaIconCount} hồ sơ có ảnh · {fallbackCount} có ký hiệu dự phòng · {verifiedCount} cơ chế đã xác minh · {pendingCount} đang chờ kiểm chứng</p><span className="data-version">Version 10.3.1</span></div>
    <div className="perk-view-controls" role="group" aria-label="Cách hiển thị Perks"><span>Hiển thị</span><button type="button" aria-pressed={viewMode==='compact'} onClick={() => setViewMode('compact')}>Biểu tượng</button><button type="button" aria-pressed={viewMode==='detail'} onClick={() => setViewMode('detail')}>Chi tiết</button></div>
    <div className={`perk-browser-grid${viewMode==='compact'?' is-compact-view':''}`}>{rendered.map((perk) => <div key={perk.id} data-audio-hover="perk.hover" data-audio-event="perk.select">{viewMode==='compact'?<a className="perk-index-compact" href={`/perks/${perk.slug}/`}><GameAsset entityId={perk.id} assetId={perk.assetId} alt="" decorative fit="contain" className="perk-icon" sizes="64px"/><span><strong>{perk.name}</strong>{perk.localizedName&&<small>{perk.localizedName}</small>}<small>{perkRole(perk)==='survivor'?'Survivor':'Killer'} · {perk.summary?perk.summary.slice(0,65):'Mở hồ sơ perk'}</small></span></a>:<PerkCard perk={perk} contextLabel={`${perkRole(perk) === 'survivor' ? 'Survivor' : 'Killer'} Perk`} sourceLabel={originLabel(perk)} compact showCategories />}</div>)}</div>
    {!visible.length && <div className="empty-state"><h2>Không tìm thấy Perk.</h2><p>Thay từ khóa hoặc nhóm hiệu ứng.</p></div>}
    {rendered.length < visible.length && <div className="section-heading"><p aria-live="polite">Đang hiện {rendered.length} / {visible.length} Perk</p><button type="button" className="button button-secondary" onClick={() => setLimit((count) => count + 48)} data-audio-event="ui.click">Xem thêm 48 Perk</button></div>}
    <div className="completeness-callout"><span className="status-flag status-partial">GAMEPLAY FIRST</span><p>Danh mục giữ độc lập dữ liệu gameplay và tình trạng ảnh. Perk chưa kiểm chứng vẫn có hồ sơ tìm được nhưng không được đưa vào Build Creator. Mỗi hồ sơ đã xác minh ghi phiên bản và nguồn đối chiếu; ký hiệu gameplay FOGLOG là ảnh dự phòng, không phải artwork trong game.</p></div>
  </>;
}
