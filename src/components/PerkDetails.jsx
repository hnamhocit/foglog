import references from '../data/repositories/references.js';
import allPerks from '../data/repositories/perks.js';
import killers from '../data/repositories/killers.js';
import survivors from '../data/repositories/survivors.js';
import GameAsset from './GameAsset.jsx';
import EntityHeader from './EntityHeader.jsx';
import MechanicText from './MechanicText.jsx';
import SourceDisclosure from './SourceDisclosure.jsx';
import TierStats from './TierStats.jsx';
import RelatedBuildPreview from './RelatedBuildPreview.jsx';
import { perkCategoryLabels } from '../lib/perk-detail-labels.js';
const normalizeName = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const perkByNormalizedName = new Map(allPerks.map((item) => [normalizeName(item.name), item]));

export default function PerkDetails({ perk, builds }) {
  const sources = (perk.sourceIds || []).map((id) => references.find((source) => source.id === id)).filter(Boolean);
  const relatedBuilds = builds.filter((build) => (build.perkIds || []).includes(perk.id));
  const ownerName = perk.ownerType === 'general' || perk.role === 'general'
    ? 'General Pool'
    : perk.sourceSurvivor || perk.sourceKiller || 'Chủ sở hữu chưa xác minh';
  const roleName = perk.role === 'survivor' ? 'Survivor' : perk.role === 'killer' || perk.sourceKiller ? 'Killer' : perk.role === 'general' ? 'Dùng chung' : 'Chưa phân loại';
  const statusPending = perk.detailsStatus === 'mechanics-pending';
  const statusIconOnly = perk.detailsStatus === 'icon-only';
  const categoryItems = (perk.categories || []).map((category) => perkCategoryLabels[category] || category.replaceAll('-', ' '));
  const synergyEntries = (perk.synergies || []).map((description) => ({
    description,
    perk: perkByNormalizedName.get(normalizeName(description)),
  }));
  const synergyPerks = synergyEntries.filter((item) => item.perk);
  const synergyNotes = synergyEntries.filter((item) => !item.perk);
  const conditions = [["Kích hoạt", perk.trigger], ["Thời lượng", perk.duration], ["Hồi chiêu", perk.cooldown], ["Giới hạn", perk.restrictions]].filter(([, value]) => value);

  const ownerKiller = killers.find((item) => item.name === perk.sourceKiller);
  const ownerSurvivor = survivors.records.find((item) => item.name === perk.sourceSurvivor);
  const ownerHref = ownerKiller ? `/killers/${ownerKiller.slug}/` : ownerSurvivor ? `/survivors/${ownerSurvivor.slug}/` : undefined;
  const patchNotes = (perk.extra || []).filter((item) => Array.isArray(item) && item.length >= 2);

  return <main id="main-content" className="entity-detail page-width entity-reference-page perk-reference-page">
    <EntityHeader backHref="/perks/" backLabel="← Perk database" entityId={perk.id} assetId={perk.assetId} alt={`${perk.name} — perk icon`} iconClass="perk-icon perk-icon-large" priority eyebrow={`${roleName} Perk`} name={perk.name} localizedName={perk.localizedName} ownerLabel={perk.ownerType === 'general' ? 'Có trong' : 'Ra mắt cùng'} owner={ownerName} ownerHref={ownerHref} context={perk.ownerType === 'general' ? `${roleName} · Pool chung` : 'Nhân vật giới thiệu Perk'} metadata={categoryItems.slice(0, 4).map((item) => <span key={item}>{item}</span>)} />

    <div className="entity-reference-columns">
      <article className="entity-reference-main">
        {statusIconOnly || statusPending ? <section className="entity-verification-state">
          <span className="status-flag status-partial">{statusIconOnly ? 'ĐÃ CÓ TÊN VÀ ICON' : 'ĐANG KIỂM CHỨNG CƠ CHẾ'}</span>
          <p>{statusIconOnly ? 'Hiệu ứng, Tier và điều kiện kích hoạt chưa được xác minh nên chưa hiển thị.' : `Hiệu ứng, Tier và điều kiện chưa được xác minh cho bản ${perk.verifiedVersion || 'hiện tại'}; Perk này chưa dùng trong Build Creator.`}</p>
        </section> : <>
          <section className="perk-primary-effect">
            <p className="eyebrow">HIỆU ỨNG TRONG TRẬN · {perk.verifiedVersion}</p>
            <p><MechanicText>{perk.summary}</MechanicText></p>
          </section>
          {perk.tiers?.length > 0 && <TierStats tiers={perk.tiers} />}

          {conditions.length > 0 && <section className="perk-conditions-section">
            <div className="detail-section-heading"><div><p className="eyebrow">CHI TIẾT KÍCH HOẠT</p><h2>Điều kiện & giới hạn</h2></div></div>
            <dl className="perk-condition-list">
              {[["Kích hoạt", perk.trigger], ["Thời lượng", perk.duration], ["Hồi chiêu", perk.cooldown], ["Giới hạn", perk.restrictions]].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd><MechanicText>{value}</MechanicText></dd></div>)}
            </dl>
          </section>}

          {perk.tip && <section className="perk-practical-guidance">
            <p className="eyebrow">GỢI Ý THỰC CHIẾN</p>
            <p><MechanicText>{perk.tip}</MechanicText></p>
          </section>}

          {(synergyPerks.length > 0 || synergyNotes.length > 0) && <section className="perk-synergy-section">
            <div className="detail-section-heading"><div><p className="eyebrow">EDITORIAL SYNERGY</p><h2>Phối hợp có thể thử</h2></div></div>
            {synergyPerks.length > 0 && <div className="perk-synergy-icons">{synergyPerks.map(({ perk: related }) => <a href={`/perks/${related.slug}/`} key={related.id} aria-label={related.name} title={related.name}><GameAsset entityId={related.id} assetId={related.assetId} alt={related.name} decorative fit="contain" className="perk-synergy-icon" sizes="64px" /><span>{related.name}</span></a>)}</div>}
            {synergyNotes.length > 0 && <ul className="perk-synergy-notes">{synergyNotes.map(({ description }, index) => <li key={`${description}-${index}`}>{description}</li>)}</ul>}
            <p className="editorial-label">Đây là gợi ý biên tập dựa trên điều kiện của Perk, không phải dữ liệu xếp hạng hay hiệu quả thống kê.</p>
          </section>}
        </>}

        {relatedBuilds.length > 0 && <section className="related-builds-section">
          <div className="detail-section-heading"><div><h2>Build liên quan</h2></div><span>{relatedBuilds.length} gợi ý</span></div>
          <div className="related-build-preview-grid">{relatedBuilds.slice(0, 4).map((build) => <RelatedBuildPreview build={build} key={build.id} />)}</div>
          {relatedBuilds.length > 4 && <a className="text-link related-more-link" href="/builds/">Xem thêm {relatedBuilds.length - 4} build trong Workshop ↗</a>}
        </section>}
        <SourceDisclosure sources={sources} version={perk.verifiedVersion || 'phiên bản chưa ghi'} intro="Hiệu ứng được diễn giải lại. Số liệu và điều kiện chỉ được trình bày khi có trạng thái xác minh cho phiên bản này." patchNotes={patchNotes} />
      </article>

      <aside className="entity-reference-sidebar">
        <section><p className="eyebrow">KIỂM CHỨNG</p><dl>
          <div><dt>Trạng thái cơ chế</dt><dd>{statusIconOnly ? 'Chưa có dữ liệu' : statusPending ? 'Đang xác minh' : `Đối chiếu ${perk.verifiedVersion || 'chưa rõ phiên bản'}`}</dd></div>
          {perk.lastVerifiedAt && <div><dt>Đối chiếu gần nhất</dt><dd>{perk.lastVerifiedAt}</dd></div>}
        </dl></section>
        {perk.assetBlocker && <p className="entity-artwork-note">Icon hiện chưa được tích hợp: quyền sử dụng ảnh của Perk này chưa được xác minh. Thông tin gameplay vẫn được giữ nguyên.</p>}
        <a className="text-link" href="/builds/">Mở Build Workshop ↗</a>
      </aside>
    </div>
  </main>;
}
