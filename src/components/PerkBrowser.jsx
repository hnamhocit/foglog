import { useEffect, useMemo, useState } from 'react';
import PerkSummaryCard from './PerkCard.jsx';
import SelectMenu from './SelectMenu.jsx';
import EntityPicker from './EntityPicker.jsx';
import functionalIcons from '../data/repositories/functional-icons.js';
import { perkCategoryLabels } from '../lib/perk-detail-labels.js';
import { normalizeSearch } from '../lib/search-normalize.js';
import { getPerkRole } from '../lib/perk-role.js';
import killers from '../data/repositories/killers.js';
import survivorsData from '../data/repositories/survivors.js';
import GameAsset from './GameAsset.jsx';

const VIEW_STORAGE_KEY = 'foglog-perk-index-view-v1';
const PAGE_SIZE = 48;
const roleOptions = [['all', 'Tất cả'], ['killer', 'Killer'], ['survivor', 'Survivor']];

const roleFor = (perk) => getPerkRole(perk) || (perk.role === 'general' ? 'general' : null);
const matchesRole = (perk, selectedRole) => selectedRole === 'all'
  || roleFor(perk) === selectedRole
  || (roleFor(perk) === 'general' && (selectedRole === 'killer' || selectedRole === 'survivor'));
const ownerName = (perk) => perk.sourceSurvivor || perk.sourceKiller || (perk.ownerType === 'general' || perk.role === 'general' ? 'General Pool' : 'Chưa xác minh');

function compareByName(left, right, mode) {
  const leftName = mode === 'vi' ? left.localizedName || left.name : left.name;
  const rightName = mode === 'vi' ? right.localizedName || right.name : right.name;
  const comparison = leftName.localeCompare(rightName, mode === 'vi' ? 'vi' : 'en', { sensitivity: 'base' });
  return mode === 'desc' ? -comparison : comparison;
}

export default function PerkBrowser({ perks }) {
  const availableCategories = useMemo(() => [...new Set(perks.flatMap((perk) => perk.categories || []))].sort(), [perks]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [owner, setOwner] = useState('');
  const [role, setRole] = useState('all');
  const [sort, setSort] = useState('asc');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [viewMode, setViewMode] = useState('icon');

  useEffect(() => {
    try {
      const savedMode = window.localStorage.getItem(VIEW_STORAGE_KEY);
      if (savedMode === 'icon' || savedMode === 'detail') setViewMode(savedMode);
    } catch { /* Local storage can be disabled; icon view remains the default. */ }
  }, []);

  const charactersByName = useMemo(() => new Map([...killers, ...survivorsData.records].map((item) => [item.name, item])), []);
  const owners = useMemo(() => [...new Set(perks.map(ownerName))].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })), [perks]);
  const ownerItems = useMemo(() => owners.map((name) => {
    const character = charactersByName.get(name);
    return {
      id: name,
      name,
      entityId: character?.id,
      localizedName: character?.localizedName,
      artwork: character?.artwork,
      assetId: character?.artwork?.assetId,
      summary: name.includes('General') ? 'General Perk pool' : '',
    };
  }), [owners, charactersByName]);

  const searchIndex = useMemo(() => new Map(perks.map((perk) => [perk.id, normalizeSearch([
    perk.name,
    perk.localizedName,
    ...(perk.aliases || []),
    ...(perk.historicalNames || []),
    perk.summary,
    perk.trigger,
    ownerName(perk),
    ...(perk.categories || []).map((item) => perkCategoryLabels[item] || item),
  ].filter(Boolean).join(' '))])), [perks]);
  const normalizedQuery = normalizeSearch(query);

  const visible = useMemo(() => perks
    .filter((perk) => searchIndex.get(perk.id)?.includes(normalizedQuery)
      && (!category || (perk.categories || []).includes(category))
      && (!owner || ownerName(perk) === owner)
      && matchesRole(perk, role))
    .sort((left, right) => compareByName(left, right, sort)),
  [perks, searchIndex, normalizedQuery, category, owner, role, sort]);

  const rendered = visible.slice(0, limit);
  const activeFilterCount = [query.trim(), category, owner, role !== 'all', sort !== 'asc'].filter(Boolean).length;
  const mediaIconCount = perks.filter((perk) => perk.assetId).length;
  const fallbackCount = perks.filter((perk) => !perk.assetId && functionalIcons.entityIcons[perk.id]).length;
  const verifiedCount = perks.filter((perk) => perk.detailsStatus === 'verified').length;
  const pendingCount = perks.filter((perk) => perk.detailsStatus === 'mechanics-pending').length;

  const changeView = (nextMode) => {
    setViewMode(nextMode);
    try { window.localStorage.setItem(VIEW_STORAGE_KEY, nextMode); } catch { /* View selection still works for this visit. */ }
  };
  const clearFilters = () => {
    setQuery('');
    setCategory('');
    setOwner('');
    setRole('all');
    setSort('asc');
    setLimit(PAGE_SIZE);
  };

  return <div className="perk-browser">
    <section className="perk-index-filters" aria-label="Tìm và lọc Perk">
      <label className="field field-search perk-index-search"><span>Tìm theo tên hoặc cơ chế</span><input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setLimit(PAGE_SIZE); }} placeholder="English, tiếng Việt, hiệu ứng hoặc nhân vật…" /></label>
      <div className="perk-role-tabs" role="tablist" aria-label="Lọc theo vai trò">
        {roleOptions.map(([id, label]) => <button type="button" role="tab" aria-selected={role === id} className={role === id ? 'is-current' : ''} onClick={() => { setRole(id); setLimit(PAGE_SIZE); }} key={id}>{label}</button>)}
      </div>
      <div className="perk-index-filter-row">
        <label className="field"><span>Nhóm gameplay</span><SelectMenu value={category} onChange={(event) => { setCategory(event.target.value); setLimit(PAGE_SIZE); }}><option value="">Tất cả nhóm</option>{availableCategories.map((item) => <option value={item} key={item}>{perkCategoryLabels[item] || 'Khác'}</option>)}</SelectMenu></label>
        <div className="field"><span>Nhân vật sở hữu</span><EntityPicker items={ownerItems} value={owner} onChange={(value) => { setOwner(value); setLimit(PAGE_SIZE); }} label="Tìm Perk theo nhân vật" placeholder="Tên nhân vật EN / VI…" allowEmpty emptyLabel="Tất cả nhân vật" compact /></div>
        <label className="field"><span>Sắp xếp</span><SelectMenu value={sort} onChange={(event) => setSort(event.target.value)}><option value="asc">English A–Z</option><option value="desc">English Z–A</option><option value="vi">Tên Việt A–Z</option></SelectMenu></label>
      </div>
    </section>

    <div className="perk-index-toolbar">
      <p className="perk-index-results" aria-live="polite"><strong>{visible.length}</strong> kết quả <span>/ {perks.length} Perk</span></p>
      <div className="perk-index-actions">
        {activeFilterCount > 0 && <button className="perk-clear-filters" type="button" onClick={clearFilters}>Xóa bộ lọc <span>{activeFilterCount}</span></button>}
        <div className="perk-view-controls" role="group" aria-label="Cách hiển thị Perk">
          <button type="button" aria-pressed={viewMode === 'icon'} onClick={() => changeView('icon')}>Biểu tượng</button>
          <button type="button" aria-pressed={viewMode === 'detail'} onClick={() => changeView('detail')}>Chi tiết</button>
        </div>
      </div>
    </div>

    <div className={`perk-browser-grid is-${viewMode}-view`}>
      {rendered.map((perk) => <div key={perk.id} data-audio-hover="perk.hover" data-audio-event="perk.select">
        {viewMode === 'icon'
          ? <a className="perk-index-compact" href={`/perks/${perk.slug}/`} aria-label={`Mở ${perk.name}${perk.localizedName ? `, ${perk.localizedName}` : ''}`}>
              <GameAsset entityId={perk.id} assetId={perk.assetId} alt="" decorative fit="contain" className="perk-icon perk-index-icon" sizes="80px" />
              <span className="perk-index-copy"><strong>{perk.name}</strong>{perk.localizedName && <small className="perk-index-local-name">{perk.localizedName}</small>}<small className="perk-index-category">{(perk.categories || []).slice(0, 1).map((item) => perkCategoryLabels[item] || 'Khác').join('') || 'Perk'}</small></span>
            </a>
          : <PerkSummaryCard perk={perk} contextLabel={`${roleFor(perk) === 'survivor' ? 'Survivor' : roleFor(perk) === 'killer' ? 'Killer' : 'General'} Perk`} showCategories />}
      </div>)}
    </div>

    {!visible.length && <div className="empty-state"><h2>Không tìm thấy Perk.</h2><p>Thay từ khóa hoặc xóa bớt bộ lọc để xem thêm.</p></div>}
    {rendered.length < visible.length && <div className="perk-index-more"><p aria-live="polite">Đang hiện {rendered.length} / {visible.length}</p><button type="button" className="button button-secondary" onClick={() => setLimit((count) => count + PAGE_SIZE)} data-audio-event="ui.click">Xem thêm {Math.min(PAGE_SIZE, visible.length - rendered.length)} Perk</button></div>}
    <p className="perk-index-status">{mediaIconCount} hồ sơ có artwork · {fallbackCount} ký hiệu FOGLOG · {verifiedCount} bộ cơ chế đã xác minh · {pendingCount} đang chờ đối chiếu. Mục chờ kiểm chứng không xuất hiện trong Build Creator.</p>
  </div>;
}
