import { useMemo, useState } from 'react';
import GameAsset from './GameAsset.jsx';
import SelectMenu from './SelectMenu.jsx';
import EntityPicker from './EntityPicker.jsx';
import killers from '../data/repositories/killers.js';
import version from '../data/repositories/game-version.js';
import { normalizeSearch } from '../lib/search-normalize.js';
const rarityOrder = ['Common','Uncommon','Rare','Very Rare','Ultra Rare','Visceral'];
export default function AddonBrowser({ addons }) {
  const [query,setQuery]=useState(''); const [rarity,setRarity]=useState(''); const [killer,setKiller]=useState(''); const [compare,setCompare]=useState([]);
  const [limit,setLimit]=useState(48);
  const killerOptions=useMemo(()=>killers.filter((entry)=>addons.some((item)=>item.killerId===entry.id)),[addons]);
  const searchIndex=useMemo(()=>new Map(addons.map((item)=>[item.id,normalizeSearch(`${item.name} ${item.localizedName} ${item.effect} ${item.mechanic} ${item.powerName || ''} ${item.killerName}`)])),[addons]);
  const normalizedQuery=normalizeSearch(query);
  const visible=useMemo(()=>addons.filter((item)=>searchIndex.get(item.id).includes(normalizedQuery) && (!rarity || item.rarity===rarity) && (!killer || item.killerId===killer)),[addons,normalizedQuery,rarity,killer,searchIndex]);
  const rendered=visible.slice(0,limit);
  const toggle=(id)=>setCompare((old)=>old.includes(id)?old.filter((item)=>item!==id):old.length<2?[...old,id]:[old[1],id]);
  const selected=compare.map((id)=>addons.find((item)=>item.id===id)).filter(Boolean);
  return <>
    <section className="filter-panel"><label className="field field-search"><span>Tìm Add-on</span><input type="search" value={query} onChange={(event)=>{setQuery(event.target.value);setLimit(48);}} placeholder="Tên, power, hiệu ứng…" /></label><label className="field"><span>Rarity</span><SelectMenu value={rarity} onChange={(event)=>{setRarity(event.target.value);setLimit(48);}}><option value="">Tất cả</option>{rarityOrder.map((item)=><option key={item}>{item}</option>)}</SelectMenu></label><div className="field"><span>Killer</span><EntityPicker items={killerOptions} value={killer} onChange={(value)=>{setKiller(value);setLimit(48);}} label="Tìm Killer" placeholder="Tên Killer hoặc tên Việt…" allowEmpty emptyLabel="Tất cả Killers" compact /></div></section>
    <div className="results-line"><p><strong>{visible.length}</strong> / {addons.length} Add-on có mechanic được đối chiếu</p><span className="data-version">{killerOptions.length} catalog · {version.supportedVersion}</span></div>
    {rarityOrder.map((rarityName)=>{const group=rendered.filter((item)=>item.rarity===rarityName);return group.length?<section className="addon-rarity-group" key={rarityName}><h2 className={`rarity-heading rarity-${rarityName.toLowerCase().replaceAll(' ','-')}`}>{rarityName}<span>{group.length}</span></h2><div className="addon-browser-grid">{group.map((addon)=> <article className="addon-browser-card" id={addon.slug} key={addon.id} data-audio-hover="ui.hover"><div className="addon-card-visual"><GameAsset entityId={addon.id} assetId={addon.assetId} alt={`${addon.name} — ${addon.rarity} add-on icon`} frameRarity={addon.rarity} fit="contain" className="addon-icon" /><div><p className="addon-card-context"><span className={`rarity-label rarity-${rarityName.toLowerCase().replaceAll(' ','-')}`}>{rarityName}</span>{addon.killerName}{addon.powerName ? ` · ${addon.powerName}` : ''}</p><h3><a href={`/addons/${addon.slug}/`} data-audio-event="addon.select">{addon.name}</a></h3>{addon.localizedName && <p className="local-name">{addon.localizedName}</p>}</div></div><p className="addon-card-effect">{addon.effect}</p><div className="addon-card-actions"><label><input type="checkbox" checked={compare.includes(addon.id)} onChange={()=>toggle(addon.id)} /> So sánh</label></div></article>)}</div></section>:null;})}
    {visible.length===0 && <p className="empty-state" role="status">Không tìm thấy add-on phù hợp. Thử tên khác hoặc bỏ bớt bộ lọc.</p>}
    {rendered.length<visible.length && <div className="section-heading"><p aria-live="polite">Đang hiện {rendered.length} / {visible.length} kết quả</p><button type="button" className="button button-secondary" onClick={()=>setLimit((count)=>count+48)} data-audio-event="ui.click">Xem thêm 48 add-on</button></div>}
    {selected.length>0 && <section className="comparison-panel" aria-live="polite"><div className="section-heading"><div><p className="eyebrow">ADD-ON · TỐI ĐA 2</p><h2>So sánh hiệu ứng</h2></div><button className="text-button" onClick={()=>setCompare([])}>Xóa so sánh</button></div><div className="comparison-grid">{selected.map((item)=><article key={item.id}><div className="comparison-addon-heading"><GameAsset entityId={item.id} assetId={item.assetId} alt={`${item.name} icon`} frameRarity={item.rarity} fit="contain" className="addon-icon" /><div><h3>{item.name}</h3><p><strong>Độ hiếm:</strong> {item.rarity || 'Chưa xác minh'}</p></div></div><p><strong>Loại tác động:</strong> {item.mechanic}</p><p>{item.effect}</p><p>{item.implication}</p></article>)}</div></section>}
    <div className="completeness-callout"><span className="status-flag">{killerOptions.length} CATALOGS COMPLETE</span><p>{addons.length} add-on có độ hiếm và cơ chế được đối chiếu cho {version.supportedVersion}. Tìm kiếm và bộ lọc xét toàn bộ danh mục; mỗi lần hiển thị tối đa 48 kết quả mới. Icon chức năng nguyên bản của FOGLOG được dùng khi thiếu ảnh.</p></div>
  </>;
}
