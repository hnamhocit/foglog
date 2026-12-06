import GameAsset from './GameAsset.jsx';
import TierStats from './TierStats.jsx';
import { perkCategoryLabels } from '../lib/perk-detail-labels.js';

export default function PerkCard({ perk, sourceLabel, contextLabel, compact = true, showCategories = false, showTierStats = true }) {
  const hasVerifiedMechanics = perk.detailsStatus === 'verified';
  const categories = (perk.categories || []).slice(0, 2);
  const summary = perk.summary?.trim();

  return <article className={`perk-card${compact ? ' perk-card-compact' : ''}`}>
    <div className="perk-card-heading">
      <GameAsset entityId={perk.id} assetId={perk.assetId} alt={`${perk.name} — perk icon`} fit="contain" className="perk-icon perk-card-icon" sizes="64px" />
      <div className="perk-card-identity">
        {(contextLabel || sourceLabel) && <p className="perk-card-context">{contextLabel}{contextLabel && sourceLabel ? ' · ' : ''}{sourceLabel}</p>}
        <h3><a href={`/perks/${perk.slug}/`}>{perk.name}</a></h3>
        {perk.localizedName && <p className="local-name">{perk.localizedName}</p>}
      </div>
    </div>
    <p className="perk-card-description">{hasVerifiedMechanics && summary
      ? summary
      : perk.detailsStatus === 'icon-only'
        ? 'Tên và artwork đã được ghi nhận; mô tả cơ chế chưa được xác minh.'
        : 'Mô tả cơ chế và Tier sẽ hiện khi có đối chiếu cho phiên bản được hỗ trợ.'}</p>
    {showTierStats && hasVerifiedMechanics && perk.tiers?.length > 0 && <TierStats tiers={perk.tiers} compact title={`Tier của ${perk.name}`} />}
    {!hasVerifiedMechanics && <span className="perk-card-status">{perk.detailsStatus === 'icon-only' ? 'Chưa có cơ chế xác minh' : 'Cơ chế đang chờ đối chiếu'}</span>}
    {showCategories && categories.length > 0 && <p className="perk-card-categories">{categories.map((category) => perkCategoryLabels[category] || category.replaceAll('-', ' ')).join(' · ')}</p>}
    <a className="perk-card-link" href={`/perks/${perk.slug}/`} aria-label={`Mở hồ sơ ${perk.name}`}>Chi tiết <span aria-hidden="true">↗</span></a>
  </article>;
}
