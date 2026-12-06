import GameAsset from './GameAsset.jsx';
import MechanicText from './MechanicText.jsx';
import TierStats from './TierStats.jsx';
import { perkCategoryLabels } from '../lib/perk-detail-labels.js';

export function PerkSummaryCard({ perk, sourceLabel, contextLabel, showCategories = false, showTierStats = true }) {
  const hasVerifiedMechanics = perk.detailsStatus === 'verified';
  const categories = (perk.categories || []).slice(0, 2);
  const summary = perk.summary?.trim();
  const description = hasVerifiedMechanics && summary
    ? summary
    : perk.detailsStatus === 'icon-only'
      ? 'Tên và biểu tượng đã được ghi nhận; cơ chế chưa được xác minh.'
      : 'Cơ chế đang chờ đối chiếu cho phiên bản được hỗ trợ.';

  return <a className="perk-card perk-summary-card" href={`/perks/${perk.slug}/`} aria-label={`Mở hồ sơ ${perk.name}`}>
    <div className="perk-card-heading">
      <GameAsset entityId={perk.id} assetId={perk.assetId} alt="" decorative fit="contain" className="perk-icon perk-card-icon" sizes="72px" />
      <div className="perk-card-identity">
        {(contextLabel || sourceLabel) && <p className="perk-card-context">{contextLabel}{contextLabel && sourceLabel ? ' · ' : ''}{sourceLabel}</p>}
        <h3>{perk.name}</h3>
        {perk.localizedName && <p className="local-name">{perk.localizedName}</p>}
      </div>
    </div>
    <p className="perk-card-description">{description}</p>
    {hasVerifiedMechanics && perk.trigger && <p className="perk-card-trigger"><strong>Khi:</strong> <MechanicText>{perk.trigger}</MechanicText></p>}
    {showTierStats && hasVerifiedMechanics && perk.tiers?.length > 0 && <TierStats tiers={perk.tiers} compact title={`Tier của ${perk.name}`} />}
    {!hasVerifiedMechanics && <span className="perk-card-status">{perk.detailsStatus === 'icon-only' ? 'Cơ chế chưa xác minh' : 'Đang kiểm chứng'}</span>}
    {showCategories && categories.length > 0 && <p className="perk-card-categories">{categories.map((category) => perkCategoryLabels[category] || 'Khác').join(' · ')}</p>}
    <span className="perk-card-open-hint" aria-hidden="true">Mở hồ sơ ↗</span>
  </a>;
}

export default PerkSummaryCard;
