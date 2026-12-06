import MechanicText from './MechanicText.jsx';
import { getTierFieldLabel } from '../lib/perk-detail-labels.js';

const tierNames = ['I', 'II', 'III'];
const valueText = (value) => typeof value === 'string' || typeof value === 'number' ? String(value) : JSON.stringify(value);

export default function TierStats({ tiers = [], compact = false, title = 'Giá trị theo Tier' }) {
  if (!Array.isArray(tiers) || tiers.length === 0) return null;

  const rows = [...new Set(tiers.flatMap((tier) => Object.keys(tier || {})))].map((key) => ({
    key,
    label: getTierFieldLabel(key),
    values: tiers.map((tier) => tier?.[key]),
  }));
  const isShared = ({ values }) => values.length === tiers.length
    && values.every((value) => value !== null && value !== undefined && valueText(value) === valueText(values[0]));
  const shared = rows.filter(isShared);
  const progressive = rows.filter((row) => !isShared(row));

  return <section className={`tier-stats${compact ? ' tier-stats-compact' : ''}`} aria-label={title}>
    {!compact && <h2 className="tier-stats-title">{title}</h2>}
    {shared.length > 0 && <dl className="tier-stats-shared">
      {shared.map(({ key, label, values }) => <div key={key}><dt>{label}</dt><dd><MechanicText>{valueText(values[0])}</MechanicText></dd></div>)}
    </dl>}
    {progressive.length > 0 && <dl className="tier-stats-progressive">
      {progressive.map(({ key, label, values }) => <div className="tier-stats-row" key={key}>
        <dt>{label}</dt>
        <dd className="tier-stats-values">{values.map((value, index) => <div className={`tier-value tier-value-${index + 1}`} key={index}>
          <span>Tier {tierNames[index] || index + 1}</span><MechanicText>{value === null || value === undefined ? '—' : valueText(value)}</MechanicText>
        </div>)}</dd>
      </div>)}
    </dl>}
    {shared.length === 0 && progressive.length === 0 && <p className="tier-stats-empty">Không có thông số Tier đã xác minh để hiển thị.</p>}
  </section>;
}
