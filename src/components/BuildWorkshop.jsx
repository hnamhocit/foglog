import BuildCard from './BuildCard.jsx';
import { useEffect, useMemo, useState } from 'react';
import killers from '../data/repositories/killers.js';
import perks from '../data/repositories/perks.js';
import addons from '../data/repositories/addons.js';
import references from '../data/repositories/references.js';
import { playFoglogAudioEvent } from '../audio/audio-manager.js';
import GameAsset from './GameAsset.jsx';
import SelectMenu from './SelectMenu.jsx';
import EntityPicker from './EntityPicker.jsx';
import EntityRouletteEntry from './EntityRouletteEntry.jsx';
import PerkQuickPreview from './PerkQuickPreview.jsx';
import { getPerkRole } from '../lib/perk-role.js';
import { normalizeSearch } from '../lib/search-normalize.js';

export default function BuildWorkshop({ curatedBuilds }) {
  const [killerId,setKillerId]=useState(killers[0]?.id || ''); const [perkSlots,setPerkSlots]=useState([null,null,null,null]); const [addonSlots,setAddonSlots]=useState([null,null]);
  const [query,setQuery]=useState(''); const [category,setCategory]=useState(''); const [saved,setSaved]=useState([]); const [status,setStatus]=useState(''); const [buildName,setBuildName]=useState('My Foglog build');
  const [perkLimit,setPerkLimit]=useState(36);
  const [buildView,setBuildView]=useState('explore'); const [favoriteKillerIds,setFavoriteKillerIds]=useState([]); const [selectedBuildKiller,setSelectedBuildKiller]=useState(killers[0]?.id||''); const [starterKiller,setStarterKiller]=useState(killers[0]?.id||''); const [buildCategory,setBuildCategory]=useState(''); const [buildDifficulty,setBuildDifficulty]=useState(''); const [buildPlaystyle,setBuildPlaystyle]=useState(''); const [beginnerOnly,setBeginnerOnly]=useState(false); const [activeBuildFragment,setActiveBuildFragment]=useState('');
  const killer=killers.find((item)=>item.id===killerId); const availableAddons=addons.filter((item)=>item.killerId===killerId);
  const buildablePerks=perks.filter((perk)=>perk.detailsStatus==='verified'&&getPerkRole(perk)==='killer');
  const categories=[...new Set(buildablePerks.flatMap((perk)=>perk.categories))].sort();
  const buildCategories=[...new Set(curatedBuilds.map((build)=>build.category))].sort();
  const buildDifficulties=[...new Set(curatedBuilds.map((build)=>build.difficulty).filter(Boolean))].sort();
  const matchesPlaystyle=(build,tag)=>{
    const killer=killers.find((item)=>item.id===build.killerId);const cats=new Set(build.perkIds.flatMap((id)=>perks.find((perk)=>perk.id===id)?.categories||[]));const archetypes=new Set(killer?.archetypes||[]);const categoryName=build.category.toLocaleLowerCase('en');
    if(tag==='information')return cats.has('information')||cats.has('aura-reading')||cats.has('tracking')||archetypes.has('information')||archetypes.has('tracking');
    if(tag==='generator-pressure')return ['generator-pressure','generator-regression','generator-slowdown','generator-blocking','regression'].some((value)=>cats.has(value));
    if(tag==='chase')return ['chase','anti-chase','anti-loop','loop-reading'].some((value)=>cats.has(value))||archetypes.has('chase')||categoryName.includes('chase');
    if(tag==='stealth')return cats.has('stealth')||cats.has('anti-stealth')||cats.has('undetectable')||archetypes.has('stealth');
    if(tag==='endgame')return cats.has('endgame')||cats.has('gate-blocking')||cats.has('killing')||categoryName.includes('endgame');
    return categoryName.includes('power synergy');
  };
  const visibleCuratedBuilds=useMemo(()=>{
    const selectedIds=buildView==='my'&&favoriteKillerIds.length?new Set([favoriteKillerIds.includes(selectedBuildKiller)?selectedBuildKiller:favoriteKillerIds[0]]):new Set([buildView==='my'?starterKiller:selectedBuildKiller]);
    return curatedBuilds.filter((build)=>selectedIds.has(build.killerId)&&(!buildCategory||build.category===buildCategory)&&(!buildDifficulty||build.difficulty===buildDifficulty)&&(!beginnerOnly||build.editorial?.classification==='beginner-friendly')&&(!buildPlaystyle||matchesPlaystyle(build,buildPlaystyle)));
  },[curatedBuilds,buildView,favoriteKillerIds,starterKiller,selectedBuildKiller,buildCategory,buildDifficulty,buildPlaystyle,beginnerOnly]);
  const matchingPerks=useMemo(()=>buildablePerks.filter((perk)=>normalizeSearch(`${perk.name} ${(perk.aliases || []).join(' ')} ${(perk.historicalNames || []).join(' ')} ${perk.localizedName} ${perk.summary}`).includes(normalizeSearch(query)) && (!category || perk.categories.includes(category))),[query,category]);
  const visiblePerks=matchingPerks.slice(0,perkLimit);

  useEffect(()=>{
    try {
      const stored=JSON.parse(localStorage.getItem('foglog-saved-builds')||'[]');
      const valid=Array.isArray(stored)?stored.filter((item)=>item&&item.id&&killers.some((entry)=>entry.id===item.killerId)&&Array.isArray(item.perkIds)&&item.perkIds.length===4&&new Set(item.perkIds).size===4&&item.perkIds.every((id)=>buildablePerks.some((perk)=>perk.id===id))&&Array.isArray(item.addonIds)&&item.addonIds.length<=2&&new Set(item.addonIds).size===item.addonIds.length&&item.addonIds.every((id)=>addons.some((addon)=>addon.id===id&&addon.killerId===item.killerId))):[];
      setSaved(valid);
      if(valid.length!==(Array.isArray(stored)?stored.length:0))localStorage.setItem('foglog-saved-builds',JSON.stringify(valid));
    } catch { setSaved([]); }
    try {
      const stored=JSON.parse(localStorage.getItem('foglog-favorite-killers')||'[]');
      const valid=Array.isArray(stored)?stored.filter((id)=>killers.some((entry)=>entry.id===id)):[];
      setFavoriteKillerIds(valid);
      if(valid.length)setSelectedBuildKiller(valid[0]);
    } catch { setFavoriteKillerIds([]); }
    const params=new URLSearchParams(window.location.search); const slug=params.get('k')||params.get('killer'); const fromLink=killers.find((item)=>item.slug===slug);
    if(fromLink) { setKillerId(fromLink.id); setSelectedBuildKiller(fromLink.id); }
    const fragment=decodeURIComponent(window.location.hash.slice(1)); const linkedBuild=curatedBuilds.find((item)=>item.slug===fragment);
    if(linkedBuild) {
      setActiveBuildFragment(linkedBuild.slug); setSelectedBuildKiller(linkedBuild.killerId); setBuildView('explore');
      window.setTimeout(()=>document.getElementById(linkedBuild.slug)?.scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}),250);
    }
    const perkIds=(params.get('p')||'').split(',').filter(Boolean); if(perkIds.length===4 && new Set(perkIds).size===4 && perkIds.every((id)=>buildablePerks.some((perk)=>perk.id===id))) setPerkSlots(perkIds);
    const addonIds=(params.get('a')||'').split(',').filter(Boolean); if(addonIds.length<=2 && addonIds.every((id)=>addons.some((addon)=>addon.id===id&&addon.killerId===fromLink?.id))) setAddonSlots([addonIds[0]||null,addonIds[1]||null]);
  },[]);

  useEffect(()=>{
    const onSavedBuildsChange=(event)=>{
      try {
        const stored=event.detail||JSON.parse(localStorage.getItem('foglog-saved-builds')||'[]');
        const valid=Array.isArray(stored)?stored.filter((item)=>item&&item.id&&killers.some((entry)=>entry.id===item.killerId)&&Array.isArray(item.perkIds)&&item.perkIds.length===4&&new Set(item.perkIds).size===4&&item.perkIds.every((id)=>buildablePerks.some((perk)=>perk.id===id))&&Array.isArray(item.addonIds)&&item.addonIds.length<=2&&new Set(item.addonIds).size===item.addonIds.length&&item.addonIds.every((id)=>addons.some((addon)=>addon.id===id&&addon.killerId===item.killerId))):[];
        setSaved(valid);
      } catch { setSaved([]); }
    };
    window.addEventListener('foglog:saved-builds-change',onSavedBuildsChange);
    return ()=>window.removeEventListener('foglog:saved-builds-change',onSavedBuildsChange);
  },[]);

  const selectPerk=(index,value)=>setPerkSlots((old)=>old.map((item,slot)=>slot===index?(value||null):item));
  const selectAddon=(index,value)=>setAddonSlots((old)=>old.map((item,slot)=>slot===index?(value||null):item));
  const chosenPerks=perkSlots.map((id)=>perks.find((perk)=>perk.id===id)).filter(Boolean);
  const chosenAddons=addonSlots.map((id)=>availableAddons.find((addon)=>addon.id===id)).filter(Boolean);
  const duplicates=new Set(perkSlots.filter(Boolean)).size!==perkSlots.filter(Boolean).length || new Set(addonSlots.filter(Boolean)).size!==addonSlots.filter(Boolean).length;
  const valid=Boolean(killer && perkSlots.every(Boolean) && !duplicates);
  const changeKiller=(id)=>{setKillerId(id);setAddonSlots((old)=>old.map((addonId)=>addons.some((addon)=>addon.id===addonId&&addon.killerId===id)?addonId:null));};
  const share=async(event)=>{
    if(!valid){setStatus('Chọn 4 Perk riêng biệt trước khi chia sẻ.');playFoglogAudioEvent('ui.error',event.nativeEvent);return;}
    const params=new URLSearchParams({k:killer.slug,p:perkSlots.join(','),a:addonSlots.filter(Boolean).join(',')}); const url=`${window.location.origin}/builds/?${params.toString()}`;
    try { await navigator.clipboard.writeText(url); setStatus('Đã copy link build.'); playFoglogAudioEvent('ui.confirm',event.nativeEvent); } catch { setStatus(url); playFoglogAudioEvent('ui.error',event.nativeEvent); }
  };
  const save=(event)=>{
    if(!valid){setStatus('Cần đủ 4 Perk riêng biệt để lưu build.');playFoglogAudioEvent('ui.error',event.nativeEvent);return;}
    const item={id:globalThis.crypto?.randomUUID?.()||String(Date.now()),name:buildName.trim()||'Foglog build',killerId,perkIds:perkSlots,addonIds:addonSlots.filter(Boolean),createdAt:new Date().toISOString()}; const next=[item,...saved].slice(0,12);
    try{localStorage.setItem('foglog-saved-builds',JSON.stringify(next));setSaved(next);setStatus('Đã lưu build trên thiết bị này.');playFoglogAudioEvent('build.complete',event.nativeEvent);}catch{setStatus('Trình duyệt không cho phép lưu local.');playFoglogAudioEvent('ui.error',event.nativeEvent);}
  };
  const saveCurated=(build)=>{
    const item={id:`curated:${build.id}`,sourceBuildId:build.id,name:build.name,killerId:build.killerId,perkIds:build.perkIds,addonIds:build.addonIds,createdAt:new Date().toISOString()};
    const next=[item,...saved.filter((entry)=>entry.sourceBuildId!==build.id)].slice(0,12);
    try{localStorage.setItem('foglog-saved-builds',JSON.stringify(next));setSaved(next);setStatus(`Đã lưu: ${build.name}`);playFoglogAudioEvent('build.complete');}catch{setStatus('Trình duyệt không cho phép lưu local.');playFoglogAudioEvent('ui.error');}
  };
  const load=(item)=>{setKillerId(item.killerId);setPerkSlots(item.perkIds);setAddonSlots([item.addonIds[0]||null,item.addonIds[1]||null]);setBuildName(item.name);setStatus(`Đã tải: ${item.name}`);};
  const removeSaved=(id)=>{const next=saved.filter((item)=>item.id!==id);setSaved(next);try{localStorage.setItem('foglog-saved-builds',JSON.stringify(next));}catch{/* no-op */}};

  return <div className="build-workshop">
    <section className="build-experience detail-section" aria-labelledby="build-experience-heading">
      <div className="section-heading"><div><p className="eyebrow">PERSONAL / EDITORIAL</p><h2 id="build-experience-heading">Build <span>library</span></h2></div><div className="build-experience-actions"><span className="data-version">Gợi ý biên tập · không gắn nhãn meta</span><EntityRouletteEntry killers={killers} perks={perks} addons={addons} triggerClassName="button button-secondary" triggerLabel="The Entity's Roulette" triggerIcon="⤨" /></div></div>
      <div className="build-view-tabs" role="group" aria-label="Chế độ xem build">
        {[['my','My Killers'],['explore','Explore Builds'],['saved','Saved Builds']].map(([id,label])=><button type="button" aria-pressed={buildView===id} className={buildView===id?'is-current':''} key={id} onClick={()=>setBuildView(id)} data-audio-event="ui.tab">{label}{id==='my'&&<small>{favoriteKillerIds.length}</small>}{id==='saved'&&<small>{saved.length}</small>}</button>)}
      </div>
      {buildView==='saved'?<div className="saved-build-library">{saved.length?saved.map((item)=>{const savedKiller=killers.find((entry)=>entry.id===item.killerId);return <article className="saved-build-card" key={item.id}><GameAsset assetId={savedKiller?.artwork?.assetId} alt="" decorative fit="contain" className="build-card-killer-portrait"/><div><p className="eyebrow">SAVED BUILD · {savedKiller?.name}</p><h3>{item.name}</h3><div className="saved-build-icons" aria-label="Perks và Add-ons đã lưu">{item.perkIds.map((id)=>{const perk=perks.find((entry)=>entry.id===id);return perk&&<GameAsset key={id} entityId={id} assetId={perk.assetId} alt={perk.name} title={perk.name} fit="contain"/>;})}{item.addonIds.map((id)=>{const addon=addons.find((entry)=>entry.id===id);return addon&&<GameAsset key={id} entityId={id} assetId={addon.assetId} alt={addon.name} title={addon.name} fit="contain" frameRarity={addon.rarity}/>;})}</div></div><div><button className="text-button" type="button" onClick={()=>load(item)}>Nạp vào builder ↑</button><button className="text-button" type="button" onClick={()=>removeSaved(item.id)} data-audio-event="ui.back">Xóa</button></div></article>}):<p className="muted-note">Chưa có build lưu trên thiết bị này. Lưu một gợi ý hoặc tạo build ở Build Creator.</p>}</div>:<>
        {buildView==='my'&&!favoriteKillerIds.length&&<p className="muted-note build-first-visit">Chưa có Killer yêu thích. Chọn một Killer để xem gợi ý khởi đầu; thêm yêu thích trong roster để tạo bộ sưu tập riêng.</p>}
        <div className="build-library-controls">
          <label className="field"><span>{buildView==='my'?'Killer khởi đầu':'Killer'}</span><EntityPicker items={killers.filter((item)=>buildView!=='my'||!favoriteKillerIds.length||favoriteKillerIds.includes(item.id))} value={buildView==='my'&&!favoriteKillerIds.length?starterKiller:selectedBuildKiller} onChange={(id)=>buildView==='my'&&!favoriteKillerIds.length?setStarterKiller(id):setSelectedBuildKiller(id)} label="Tìm Killer" placeholder="Tên Killer hoặc tên Việt…" compact /></label>
          <label className="field"><span>Playstyle</span><SelectMenu value={buildPlaystyle} onChange={(event)=>setBuildPlaystyle(event.target.value)}><option value="">Tất cả</option>{[['information','Information'],['generator-pressure','Generator pressure'],['chase','Chase'],['stealth','Stealth'],['endgame','Endgame'],['power-synergy','Power synergy']].map(([value,label])=><option value={value} key={value}>{label}</option>)}</SelectMenu></label>
          <label className="field"><span>Nhóm build</span><SelectMenu value={buildCategory} onChange={(event)=>setBuildCategory(event.target.value)}><option value="">Tất cả</option>{buildCategories.map((item)=><option value={item} key={item}>{item}</option>)}</SelectMenu></label>
          <label className="field"><span>Độ khó biên tập</span><SelectMenu value={buildDifficulty} onChange={(event)=>setBuildDifficulty(event.target.value)}><option value="">Tất cả</option>{buildDifficulties.map((item)=><option value={item} key={item}>{item}</option>)}</SelectMenu></label>
          <label className="build-beginner-filter"><input type="checkbox" checked={beginnerOnly} onChange={(event)=>setBeginnerOnly(event.target.checked)}/> Beginner-friendly</label>
        </div>
        {buildView==='my'&&favoriteKillerIds.length>0&&<div className="favorite-killer-pills">{favoriteKillerIds.map((id)=>{const entry=killers.find((item)=>item.id===id);return entry&&<button type="button" key={id} className={selectedBuildKiller===id?'is-current':''} aria-pressed={selectedBuildKiller===id} onClick={()=>setSelectedBuildKiller(id)}>{entry.name}</button>;})}<small>Đang hiển thị gợi ý cho Killer đã chọn.</small></div>}
        {visibleCuratedBuilds.length?<div className="build-card-grid">{visibleCuratedBuilds.map((build)=><BuildCard key={build.id} build={build} killer={killers.find((item)=>item.id===build.killerId)} perks={perks} addons={addons} references={references} fragmentId={!activeBuildFragment||build.slug===activeBuildFragment?build.slug:null} onSave={saveCurated} onLoad={(item)=>{load(item);window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}}/>)}</div>:<p className="muted-note">Không có build khớp bộ lọc hiện tại. Hãy thử Killer hoặc playstyle khác.</p>}
        <div className="build-fragment-index" aria-hidden="true">{curatedBuilds.filter((build)=>!visibleCuratedBuilds.some((visible)=>visible.slug===build.slug)).map((build)=><span id={build.slug} key={build.slug}/>)}</div>
      </>}
    </section>
    <section className="builder-panel"><div className="builder-heading"><div><p className="eyebrow">BUILD CREATOR / LOCAL SAVE</p><h2>Tự lắp loadout</h2></div><span className="status-flag status-partial">NO ACCOUNT REQUIRED</span></div>
      <div className="builder-controls"><label className="field"><span>Killer</span><EntityPicker items={killers} value={killerId} onChange={changeKiller} label="Tìm Killer" placeholder="Tên Killer hoặc tên Việt…" /></label><label className="field"><span>Tên build</span><input value={buildName} onChange={(event)=>setBuildName(event.target.value)} /></label></div>
      {killer && <div className="builder-killer-preview"><GameAsset assetId={killer.artwork?.assetId} alt={`${killer.name} character portrait`} fit="contain" className="builder-killer-portrait"/><div><p className="eyebrow">KILLER ĐANG CHỌN</p><strong>{killer.name}</strong><small>{killer.localizedName} · {killer.powerName || 'Power chưa xác minh'}</small>{killer.artwork?.sourceType === 'user-provided-local' ? <small className="tier-art-note">Ảnh local người dùng cung cấp · quyền gốc chưa xác minh</small> : killer.artwork?.status === 'rights-blocked' && <small className="tier-art-note">Licensed art · cần quyền chủ IP</small>}</div></div>}
      <div className="builder-loadout"><section><h3>4 Killer Perk slots <small>{chosenPerks.length}/4</small></h3>{perkSlots.map((id,index)=>{const selected=perks.find((item)=>item.id===id);return <label className={`build-slot${id ? ' is-filled' : ''}`} key={index}><span>0{index+1}</span><GameAsset entityId={selected?.id} assetId={selected?.assetId} alt={selected?`${selected.name} icon`:''} decorative={!selected} fit="contain" className="perk-icon-small" /><EntityPicker items={buildablePerks} value={id||''} onChange={(value)=>selectPerk(index,value)} label={`Chọn Killer Perk ${index+1}`} placeholder="Tên Perk, tiếng Việt hoặc hiệu ứng…" allowEmpty emptyLabel="Bỏ Perk" disabledIds={perkSlots.filter((other,slot)=>slot!==index&&other)} compact /></label>;})}</section>
        <section><h3>2 Power Add-on slots <small>{chosenAddons.length}/2</small></h3>{addonSlots.map((id,index)=>{const selected=availableAddons.find((item)=>item.id===id);return <label className={`build-slot${id ? ' is-filled' : ''}`} key={index}><span>0{index+1}</span><GameAsset entityId={selected?.id} assetId={selected?.assetId} alt={selected?`${selected.name} icon`:''} decorative={!selected} fit="contain" className="perk-icon-small" frameRarity={selected?.rarity} /><EntityPicker items={availableAddons} value={id||''} onChange={(value)=>selectAddon(index,value)} label={`Chọn Power Add-on ${index+1}`} placeholder="Tên Add-on, power hoặc hiệu ứng…" allowEmpty emptyLabel="Không chọn Add-on" disabledIds={addonSlots.filter((other,slot)=>slot!==index&&other)} compact /></label>;})}{availableAddons.length===0&&<p className="muted-note">Chưa có dữ liệu Add-on cho {killer?.name}; lựa chọn sẽ hiện trong slot khi catalog được bổ sung.</p>}</section></div>
      <div className="builder-review"><div><p className="eyebrow">LOADOUT REVIEW</p><h3>{killer?.name || 'Chọn Killer'}</h3>{chosenPerks.length?chosenPerks.map((perk)=><p className="review-loadout-item" key={perk.id}><GameAsset entityId={perk.id} assetId={perk.assetId} alt={`${perk.name} icon`} fit="contain" className="perk-icon-small" /><span><strong>{perk.name}</strong> — {perk.summary}</span></p>):<p className="muted-note">Chọn perk để xem mô tả và synergy.</p>}{chosenAddons.map((addon)=><p className="review-loadout-item" key={addon.id}><GameAsset entityId={addon.id} assetId={addon.assetId} alt={`${addon.name} icon`} fit="contain" className="perk-icon-small" frameRarity={addon.rarity} /><span><strong>{addon.name}</strong> — {addon.effect}</span></p>)}</div><div className="builder-actions"><button className="button button-primary" type="button" onClick={save} disabled={!valid} data-audio-silent>Lưu trên thiết bị</button><button className="button button-secondary" type="button" onClick={share} data-audio-silent>Copy link chia sẻ</button><p role="status" aria-live="polite">{status || (duplicates?'Không thể chọn trùng Perk/Add-on.':valid?'Đủ 4 perk riêng biệt.':'Chọn đủ 4 Perk để lưu hoặc chia sẻ.')}</p></div></div>
    </section>
    <section className="builder-library"><div className="section-heading"><div><p className="eyebrow">PERK PICKER</p><h2>Chọn Perk từ database</h2></div><span className="data-version">{matchingPerks.length} Perk phù hợp · {buildablePerks.length} cơ chế đã biên tập</span></div><div className="filter-panel"><label className="field field-search"><span>Tìm Perk</span><input type="search" value={query} onChange={(event)=>{setQuery(event.target.value);setPerkLimit(36);}} placeholder="Tên, hiệu ứng…" /></label><label className="field"><span>Nhóm</span><SelectMenu value={category} onChange={(event)=>{setCategory(event.target.value);setPerkLimit(36);}}><option value="">Tất cả</option>{categories.map((item)=><option key={item}>{item}</option>)}</SelectMenu></label></div><div className="perk-picker-grid">{visiblePerks.map((perk)=><article key={perk.id}><div className="perk-picker-heading"><PerkQuickPreview perk={perk} iconSize="picker" /><span><strong>{perk.name}</strong><small>{perk.localizedName && `${perk.localizedName} · `}{perk.sourceKiller}</small></span></div><button type="button" className="text-button" onClick={()=>selectPerk(perkSlots.findIndex((slot)=>!slot),perk.id)} disabled={perkSlots.includes(perk.id)||perkSlots.every(Boolean)} data-audio-event="perk.select">{perkSlots.includes(perk.id)?'Đã chọn':'Thêm vào slot trống'}</button></article>)}</div>{visiblePerks.length<matchingPerks.length&&<button type="button" className="button button-secondary" onClick={()=>setPerkLimit((count)=>count+36)}>Xem thêm {Math.min(36,matchingPerks.length-visiblePerks.length)} Perk</button>}</section>
  </div>;
}
