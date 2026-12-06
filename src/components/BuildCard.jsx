import GameAsset from './GameAsset.jsx';
import GlossaryText from './GlossaryText.jsx';
import PerkQuickPreview from './PerkQuickPreview.jsx';

export default function BuildCard({ build, killer, survivor, perks = [], addons = [], items = [], itemAddons = [], references = [], onLoad, onSave, variant = 'detailed', fragmentId = build.slug }) {
  const isSurvivor = build.role === 'survivor' || Boolean(build.survivorId);
  const character = isSurvivor ? (survivor || null) : (killer || null);
  const perkItems = (build.perkIds || []).map((id) => perks.find((item) => item.id === id)).filter(Boolean).slice(0, 4);
  const addonItems = (isSurvivor ? (build.itemAddonIds || build.addonIds || []).map((id) => itemAddons.find((item) => item.id === id)) : (build.addonIds || []).map((id) => addons.find((item) => item.id === id))).filter(Boolean).slice(0, 2);
  const selectedItem = isSurvivor ? items.find((item) => item.id === build.itemId) : null;
  const slot = (entity, type, compact = false) => {
    if (!entity) return null;
    if (type === 'perk') return <div className="build-icon-slot perk-build-slot" key={entity.id}>
      <PerkQuickPreview perk={entity} iconSize={compact ? 'compact' : 'standard'} />
    </div>;
    return <a className="build-icon-slot" href={`/${type === 'item' ? 'items' : 'addons'}/${entity.slug}/`} key={entity.id} aria-label={entity.name}>
      <GameAsset entityId={entity.id} assetId={entity.assetId} alt="" decorative fit="contain" className={`${type}-icon-small`} sizes="96px" frameRarity={type === 'addon' ? entity.rarity : undefined} />
      <span className="build-slot-tooltip" role="tooltip"><strong>{entity.name}</strong>{compact && (entity.summary || entity.effect) && <small>{entity.summary || entity.effect}</small>}</span>
    </a>;
  };
  const description = build.description || 'Chi tiết chiến thuật chưa được biên tập.';
  const editorial = build.editorial || {};
  const perkRationales = new Map((editorial.perkRationale || []).map((entry) => [entry.perkId, entry.rationale]));
  const addonRationales = new Map((editorial.equipmentRationale || []).map((entry) => [entry.addonId, entry.rationale]));
  const sourceIds = editorial.verification?.sourceIds || build.sourceIds || [];
  const sourceReferences = sourceIds.map((id) => references.find((source) => source.id === id)).filter(Boolean);

  if (variant === 'compact') return <article className={`build-card build-card-compact${isSurvivor ? ' is-survivor-build' : ''}`} id={fragmentId || undefined}>
    <header className="build-card-compact-head">
      <GameAsset assetId={character?.artwork?.assetId} alt={character ? `${character.name} portrait` : ''} decorative={!character} fit="contain" className="build-card-killer-portrait" sizes="80px" />
      <div className="build-card-compact-identity"><span>{isSurvivor ? 'Survivor · gợi ý chung' : 'Killer'}</span><strong>{character?.name || (isSurvivor ? build.survivorName : build.killerName) || 'Nhân vật chưa xác định'}</strong><h3>{build.name}</h3>{build.nameEn && <small className="build-name-en">{build.nameEn}</small>}<div className="build-card-compact-meta"><span>{editorial.classification || build.difficulty || 'Gợi ý biên tập'}</span><span>{build.playstyle || build.category || 'Theo lối chơi'}</span></div></div>
    </header>
    <p className="build-card-summary"><GlossaryText text={description} maxTerms={1} /></p>
    <div className="build-equipment" aria-label="Perk và trang bị trong loadout">
      <div className="build-equipment-group build-equipment-perks"><span>Perks</span><div>{perkItems.map((item) => slot(item, 'perk', true))}</div></div>
      {(selectedItem || addonItems.length > 0) && <div className="build-equipment-group build-equipment-secondary"><span>{isSurvivor ? 'Item / Add-ons' : 'Add-ons'}</span><div>{selectedItem && slot(selectedItem, 'item', true)}{addonItems.map((item) => slot(item, 'addon', true))}</div></div>}
    </div>
    <a className="build-compact-cta" href={isSurvivor ? '/builds/' : `/builds/?k=${character?.slug || ''}&p=${(build.perkIds || []).join(',')}&a=${(build.addonIds || []).join(',')}`}>Mở Build Workshop <span aria-hidden="true">↗</span></a>
  </article>;

  return <article className="build-card" id={fragmentId || undefined}>
    <div className="build-card-killer"><GameAsset assetId={character?.artwork?.assetId} alt="" decorative fit="contain" className="build-card-killer-portrait" sizes="56px" /><span><small>{isSurvivor ? 'SURVIVOR' : 'KILLER'}</small><strong>{character?.name || (isSurvivor ? build.survivorName : build.killerName) || 'Nhân vật chưa xác định'}</strong></span></div>
    <p className="eyebrow">{editorial.classification || build.category || 'Gợi ý'} · {build.difficulty || 'Biên tập'} · {build.version || '—'}</p><h3>{build.name}</h3>{build.nameEn && <p className="build-name-en">{build.nameEn}</p>}<p className="build-card-summary"><GlossaryText text={description} maxTerms={1} /></p>
    <div className="build-loadout-group"><small>PERKS / {String(perkItems.length).padStart(2, '0')}</small><div className="build-icon-row">{perkItems.map((item) => slot(item, 'perk'))}</div></div>
    <div className="build-loadout-group build-addon-group"><small>{isSurvivor ? 'ITEM / ADD-ONS' : 'ADD-ONS'} / {String((selectedItem ? 1 : 0) + addonItems.length).padStart(2, '0')}</small><div className="build-icon-row">{selectedItem && slot(selectedItem, 'item')}{addonItems.map((item) => slot(item, 'addon'))}{!selectedItem && !addonItems.length && <span className="build-empty-slots">{isSurvivor ? 'Chưa có item trong gợi ý này.' : 'Chưa có Add-on trong gợi ý này.'}</span>}</div></div>
    <details className="build-explanation"><summary>Chiến thuật & chi tiết</summary>
      <section><h4>Perk phối hợp ra sao</h4><p><GlossaryText text={editorial.synergyExplanation || build.whyItWorks || description} maxTerms={2} /></p></section>
      {editorial.powerSynergy && <section><h4>{isSurvivor ? 'Vai trò trong trận' : 'Kết hợp với Power'}</h4><p><GlossaryText text={editorial.powerSynergy} maxTerms={2} /></p></section>}
      <section><h4>Lý do chọn từng Perk</h4><ul className="build-rationale-list">{(build.perkIds || []).map((id) => { const perk = perks.find((item) => item.id === id); return perk && <li key={id}><a href={`/perks/${perk.slug}/`}>{perk.name}</a><span>{perkRationales.get(id) || perk.summary}</span></li>; })}</ul></section>
      {addonItems.length > 0 && <section><h4>Lý do chọn Add-on</h4><ul className="build-rationale-list">{addonItems.map((addon) => <li key={addon.id}><a href={`/addons/${addon.slug}/`}>{addon.name}</a><span>{addonRationales.get(addon.id) || addon.effect || addon.summary}</span></li>)}</ul></section>}
      {selectedItem && <section><h4>Item</h4><p>{editorial.itemConfiguration || `Item được chọn: ${selectedItem.name}.`}</p></section>}
      {editorial.itemConfiguration && !selectedItem && <section><h4>Item / Item Add-on</h4><p>{editorial.itemConfiguration}</p></section>}
      {editorial.strategy && <section className="build-strategy"><h4>Trong trận</h4><div><strong>Đầu trận</strong><p><GlossaryText text={editorial.strategy.early} maxTerms={1} /></p><strong>Giữa trận</strong><p><GlossaryText text={editorial.strategy.mid} maxTerms={1} /></p><strong>Cuối trận</strong><p><GlossaryText text={editorial.strategy.late} maxTerms={1} /></p></div></section>}
      {(editorial.strengths || build.advantages || []).length > 0 && <section><h4>Điểm mạnh</h4><ul>{(editorial.strengths || build.advantages).map((item) => <li key={item}>{item}</li>)}</ul></section>}
      {(editorial.weaknesses || build.weaknesses || []).length > 0 && <section><h4>Điểm yếu</h4><ul>{(editorial.weaknesses || build.weaknesses).map((item) => <li key={item}>{item}</li>)}</ul></section>}
      {editorial.avoidWhen && <section><h4>Khi nào nên tránh</h4><p>{editorial.avoidWhen}</p></section>}
      {editorial.alternatives?.length > 0 && <section><h4>Phương án thay thế</h4><ul>{editorial.alternatives.map((item) => <li key={item}>{item}</li>)}</ul></section>}
      {sourceReferences.length > 0 && <details className="build-sources"><summary>Nguồn đối chiếu · {sourceReferences.length}</summary><ul>{sourceReferences.map((source) => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a></li>)}</ul><small>Đối chiếu phiên bản {build.version}; lượt kiểm tra {build.verifiedAt || editorial.verification?.checkedAt}.</small></details>}
    </details>
    <div className="build-card-bottom"><small>GAME {build.version || '—'} · EDITORIAL</small><div className="build-card-actions">{onSave && <button className="text-button" type="button" onClick={() => onSave(build)} data-audio-event="ui.toggle">Lưu build ♡</button>}{onLoad ? <button className="text-button" type="button" onClick={() => onLoad(build)}>Nạp vào builder ↑</button> : <a className="text-link" href={`/builds/?k=${character?.slug || ''}&p=${(build.perkIds || []).join(',')}&a=${(build.addonIds || []).join(',')}`}>Mở trong builder ↗</a>}</div></div>
  </article>;
}
