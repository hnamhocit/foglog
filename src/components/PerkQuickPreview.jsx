import GameAsset from './GameAsset.jsx';
import TierStats from './TierStats.jsx';

export default function PerkQuickPreview({ perk, iconSize = 'compact' }) {
  if (!perk) return null;
  const owner = perk.sourceSurvivor || perk.sourceKiller || 'General Pool';
  const role = perk.role === 'survivor' || perk.sourceSurvivor ? 'Survivor' : perk.role === 'killer' || perk.sourceKiller ? 'Killer' : 'General';
  const verified = perk.detailsStatus === 'verified';

  return <details className={`perk-quick-preview perk-quick-preview-${iconSize}`} name="foglog-perk-quick-preview" data-perk-quick-preview>
    <summary aria-label={`Xem nhanh Perk ${perk.name}`} data-perk-preview-trigger>
      <GameAsset entityId={perk.id} assetId={perk.assetId} alt="" decorative fit="contain" className="perk-icon perk-preview-icon" sizes="64px" />
      <span className="sr-only">Xem nhanh {perk.name}</span>
    </summary>
    <div className="perk-quick-preview-panel" aria-label={`Xem nhanh ${perk.name}`}>
      <div className="perk-quick-preview-heading">
        <GameAsset entityId={perk.id} assetId={perk.assetId} alt="" decorative fit="contain" className="perk-icon perk-preview-large-icon" sizes="80px" />
        <div><span className="perk-quick-preview-role">{role} Perk · {owner}</span><h3>{perk.name}</h3>{perk.localizedName && <p>{perk.localizedName}</p>}</div>
      </div>
      <p className="perk-quick-preview-summary">{verified && perk.summary ? perk.summary : 'Cơ chế đang chờ đối chiếu; xem hồ sơ để biết trạng thái và nguồn.'}</p>
      {verified && perk.trigger && <p className="perk-quick-preview-condition"><strong>Kích hoạt:</strong> {perk.trigger}</p>}
      {verified && perk.tiers?.length > 0 && <TierStats tiers={perk.tiers} compact title={`Giá trị Tier của ${perk.name}`} />}
      <a className="perk-quick-preview-link" href={`/perks/${perk.slug}/`}>Mở hồ sơ đầy đủ ↗</a>
    </div>
  </details>;
}
