import GameAsset from './GameAsset.jsx';

export default function BuildCard({ build, killer, survivor, perks = [], addons = [], items = [], itemAddons = [], onLoad, onSave, variant = 'detailed', fragmentId = build.slug }) {
  const isSurvivor = build.role === 'survivor' || Boolean(build.survivorId);
  const character = isSurvivor ? (survivor || null) : (killer || null);
  const perkItems = (build.perkIds || []).map((id) => perks.find((item) => item.id === id)).filter(Boolean).slice(0, 4);
  const addonItems = (isSurvivor ? (build.itemAddonIds || build.addonIds || []).map((id) => itemAddons.find((item) => item.id === id)) : (build.addonIds || []).map((id) => addons.find((item) => item.id === id))).filter(Boolean).slice(0, 2);
  const selectedItem = isSurvivor ? items.find((item) => item.id === build.itemId) : null;
  const slot = (entity, type, compact = false) => entity && <a className="build-icon-slot" href={`/${type === 'perk' ? 'perks' : type === 'item' ? 'items' : 'addons'}/${entity.slug}/`} key={entity.id} aria-label={entity.name}>
    <GameAsset entityId={entity.id} assetId={entity.assetId} alt="" decorative fit="contain" className={`${type}-icon-small`} sizes="96px" />
    <span className="build-slot-tooltip" role="tooltip"><strong>{entity.name}</strong>{compact && (entity.summary || entity.effect) && <small>{entity.summary || entity.effect}</small>}</span>
  </a>;
  const description = build.description || 'Chi tiết chiến thuật chưa được biên tập.';
  const advantages = Array.isArray(build.advantages) ? build.advantages : [];
  const weaknesses = Array.isArray(build.weaknesses) ? build.weaknesses : [];

  if (variant === 'compact') return <article className={`build-card build-card-compact${isSurvivor ? ' is-survivor-build' : ''}`} id={fragmentId || undefined}>
    <header className="build-card-compact-head">
      <GameAsset assetId={character?.artwork?.assetId} alt={character ? `${character.name} portrait` : ''} decorative={!character} fit="contain" className="build-card-killer-portrait" sizes="80px" />
      <div className="build-card-compact-identity"><span>{isSurvivor ? 'Survivor · gợi ý chung' : 'Killer'}</span><strong>{character?.name || (isSurvivor ? build.survivorName : build.killerName) || 'Nhân vật chưa xác định'}</strong><h3>{build.name}</h3><div className="build-card-compact-meta"><span>{build.difficulty || 'Gợi ý biên tập'}</span><span>{build.playstyle || build.category || 'Theo lối chơi'}</span></div></div>
    </header>
    <p className="build-card-summary">{description}</p>
    <div className="build-equipment" aria-label="Perk và trang bị trong loadout">
      <div className="build-equipment-group build-equipment-perks"><span>Perks</span><div>{perkItems.map((item) => slot(item, 'perk', true))}</div></div>
      {(selectedItem || addonItems.length > 0) && <div className="build-equipment-group build-equipment-secondary"><span>{isSurvivor ? 'Item / Add-ons' : 'Add-ons'}</span><div>{selectedItem && slot(selectedItem, 'item', true)}{addonItems.map((item) => slot(item, 'addon', true))}</div></div>}
    </div>
    <a className="build-compact-cta" href={isSurvivor ? '/builds/' : `/builds/?k=${character?.slug || ''}&p=${(build.perkIds || []).join(',')}&a=${(build.addonIds || []).join(',')}`}>Mở Build Workshop <span aria-hidden="true">↗</span></a>
  </article>;

  return <article className="build-card" id={fragmentId || undefined}>
    <div className="build-card-killer"><GameAsset assetId={character?.artwork?.assetId} alt="" decorative fit="contain" className="build-card-killer-portrait" sizes="56px" /><span><small>{isSurvivor ? 'SURVIVOR' : 'KILLER'}</small><strong>{character?.name || (isSurvivor ? build.survivorName : build.killerName) || 'Nhân vật chưa xác định'}</strong></span></div>
    <p className="eyebrow">{build.category || 'Gợi ý'} · {build.difficulty || 'Biên tập'}</p><h3>{build.name}</h3><p className="build-card-summary">{description}</p>
    <div className="build-loadout-group"><small>PERKS / {String(perkItems.length).padStart(2, '0')}</small><div className="build-icon-row">{perkItems.map((item) => slot(item, 'perk'))}</div></div>
    <div className="build-loadout-group build-addon-group"><small>{isSurvivor ? 'ITEM / ADD-ONS' : 'ADD-ONS'} / {String((selectedItem ? 1 : 0) + addonItems.length).padStart(2, '0')}</small><div className="build-icon-row">{selectedItem && slot(selectedItem, 'item')}{addonItems.map((item) => slot(item, 'addon'))}{!selectedItem && !addonItems.length && <span className="build-empty-slots">{isSurvivor ? 'Chưa có item trong gợi ý này.' : 'Chưa có Add-on trong gợi ý này.'}</span>}</div></div>
    <details className="build-explanation"><summary>Chiến thuật & chi tiết</summary><p>{build.whyItWorks || description}</p>{advantages.length > 0 && <p><strong>Ưu điểm:</strong> {advantages.join(' ')}</p>}{weaknesses.length > 0 && <p><strong>Hạn chế:</strong> {weaknesses.join(' ')}</p>}<ul>{(build.perkIds || []).map((id) => { const perk = perks.find((item) => item.id === id); return perk && <li key={id}>{perk.name}</li>; })}{(build.addonIds || []).map((id) => { const addon = [...addons, ...itemAddons].find((item) => item.id === id); return addon && <li key={id}>{addon.name}</li>; })}</ul></details>
    <div className="build-card-bottom"><small>GAME {build.version || '—'} · EDITORIAL</small><div className="build-card-actions">{onSave && <button className="text-button" type="button" onClick={() => onSave(build)} data-audio-event="ui.toggle">Lưu build ♡</button>}{onLoad ? <button className="text-button" type="button" onClick={() => onLoad(build)}>Nạp vào builder ↑</button> : <a className="text-link" href={`/builds/?k=${character?.slug || ''}&p=${(build.perkIds || []).join(',')}&a=${(build.addonIds || []).join(',')}`}>Mở trong builder ↗</a>}</div></div>
  </article>;
}
