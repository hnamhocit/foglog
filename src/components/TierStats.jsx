import MechanicText from './MechanicText.jsx';
import { getTierComparison } from '../lib/perk-tiers.js';

export default function TierStats({ tiers = [], compact = false, title = 'Giá trị theo Tier' }) {
  const comparison = getTierComparison(tiers);
  if (comparison.kind === 'empty') return null;

  return <section className={`tier-stats${compact ? ' tier-stats-compact' : ''}`} aria-label={title}>
    {!compact && <h2 className="tier-stats-title">{title}</h2>}

    {comparison.kind === 'descriptions' ? <>
      {comparison.shared.length > 0 && <dl className="tier-stats-shared" aria-label="Cơ chế giống nhau ở mọi Tier">
        {comparison.shared.map(({ key, label, text }) => <div className={!label ? 'is-unlabeled' : ''} key={`${key}-${text}`}>
          {label && <dt>{label}</dt>}
          <dd><MechanicText>{text}</MechanicText></dd>
        </div>)}
      </dl>}
      {comparison.tiers.some((tier) => tier.lines.length > 0) && <div className="tier-stats-descriptions">
        {comparison.tiers.map(({ label, lines }, index) => lines.length > 0 && <article className="tier-description" key={`${label}-${index}`}>
          <h3>{label}</h3>
          {lines.map((line, lineIndex) => <p key={`${lineIndex}-${line.key}-${line.text}`}>{line.label && <strong>{line.label}: </strong>}<MechanicText>{line.text}</MechanicText></p>)}
        </article>)}
      </div>}
    </> : <>
      {comparison.shared.length > 0 && <dl className="tier-stats-shared" aria-label="Cơ chế giống nhau ở mọi Tier">
        {comparison.shared.map(({ key, label, values }) => <div className={!label ? 'is-unlabeled' : ''} key={key}>
          <dt>{label}</dt>
          <dd><MechanicText>{String(values[0])}</MechanicText></dd>
        </div>)}
      </dl>}

      {comparison.rows.length > 0 && <div className="tier-stats-table" role="table" aria-label="So sánh giá trị theo Tier">
        <div className="tier-stats-row tier-stats-header" role="row">
          <span role="columnheader">Thuộc tính</span>
          {comparison.tiers.map((label, index) => <span className={`tier-column tier-column-${index + 1}`} role="columnheader" key={`${label}-${index}`}>{label}</span>)}
        </div>
        {comparison.rows.map(({ key, label, values }) => <div className="tier-stats-row" role="row" key={key}>
          <span className="tier-stats-attribute" role="rowheader">{label}</span>
          {values.map((value, index) => <span className={`tier-value tier-value-${index + 1}`} role="cell" key={`${key}-${index}`}>
            <strong>{value === null || value === undefined ? '—' : <MechanicText>{String(value)}</MechanicText>}</strong>
          </span>)}
        </div>)}
      </div>}

      {comparison.shared.length === 0 && comparison.rows.length === 0 && <p className="tier-stats-empty">Không có giá trị Tier đã xác minh để so sánh.</p>}
    </>}
  </section>;
}
