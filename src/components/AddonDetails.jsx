import references from '../data/repositories/references.js';
import killers from '../data/repositories/killers.js';
import EntityHeader from './EntityHeader.jsx';
import MechanicText, { extractMechanicMetrics } from './MechanicText.jsx';
import RelatedBuildPreview from './RelatedBuildPreview.jsx';
import SourceDisclosure from './SourceDisclosure.jsx';

const genericImplications = new Set([
  'Lựa chọn này thay đổi cách vận hành Power; kiểm tra điều kiện và đánh đổi trước khi kết hợp add-on.',
  'Thông tin chỉ xuất hiện theo điều kiện và phạm vi ghi trong hiệu ứng; chú ý khoảng cách khi chọn mục tiêu.',
  'Trạng thái máu, loại đòn đánh và thời điểm kích hoạt quyết định lợi ích của lựa chọn này.',
  'Hiệu ứng thay đổi tín hiệu mà Survivor hoặc Killer nhận được; căn thời gian tiếp cận theo cửa sổ kích hoạt.',
  'Thay đổi nhịp di chuyển hoặc chu kỳ Power; các mức tăng và giảm trong hiệu ứng cần được tính cùng nhau.',
  'Lợi ích phụ thuộc vào tuyến di chuyển, trạng thái vật cản và mục tiêu đang gây áp lực.',
  'Tín hiệu âm thanh bổ sung hỗ trợ theo dấu, trong giới hạn của điều kiện kích hoạt.',
]);
const genericUseCases = new Set([
  'Đọc kỹ điều kiện và đánh đổi của add-on trước khi ghép vào loadout.',
  'Theo dõi tín hiệu vị trí để chọn mục tiêu hoặc tuyến tiếp cận phù hợp.',
  'Cân nhắc trạng thái máu và điều kiện kích hoạt trước khi chọn đòn đánh.',
  'Tận dụng cửa sổ che tín hiệu để thay đổi hướng tiếp cận.',
  'Căn thời điểm dùng Power theo thay đổi tốc độ hoặc thời gian hồi được ghi ở trên.',
  'Chọn tuyến gây áp lực có mục tiêu hoặc vật cản phù hợp với hiệu ứng.',
  'Dùng tín hiệu âm thanh để duy trì theo dấu mục tiêu.',
]);

export default function AddonDetails({ addon, builds }) {
  const sources = (addon.sourceIds || []).map((id) => references.find((source) => source.id === id)).filter(Boolean);
  const relatedBuilds = builds.filter((build) => [...(build.addonIds || []), ...(build.itemAddonIds || [])].includes(addon.id));
  const owner = addon.killerName || addon.itemName || 'Chủ sở hữu chưa xác minh';
  const associatedKiller = addon.killerId ? killers.find((killer) => killer.id === addon.killerId) : null;
  const metrics = extractMechanicMetrics(addon.effect);
  const caveat = addon.implication && addon.implication !== addon.effect && !genericImplications.has(addon.implication) ? addon.implication : null;
  const useCase = addon.useCase && addon.useCase !== addon.effect && !genericUseCases.has(addon.useCase) ? addon.useCase : null;
  const advantages = Array.isArray(addon.advantages) ? addon.advantages : [];
  const disadvantages = Array.isArray(addon.disadvantages) ? addon.disadvantages : [];

  const category = addon.killerName ? 'Killer Power Add-on' : 'Item Add-on';

  return <main id="main-content" className="entity-detail page-width entity-reference-page addon-reference-page">
    <EntityHeader backHref="/addons/" backLabel="← Add-on database" entityId={addon.id} assetId={addon.assetId} alt={`${addon.name} — ${addon.rarity} add-on icon`} iconClass="addon-icon addon-icon-large" frameRarity={addon.rarity} priority eyebrow={category} name={addon.name} localizedName={addon.localizedName} ownerLabel={addon.killerName ? 'Dùng cho Killer' : 'Dùng cho vật phẩm'} owner={owner} ownerHref={associatedKiller ? `/killers/${associatedKiller.slug}/` : undefined} context={addon.powerName ? `Power · ${addon.powerName}` : undefined} metadata={<><span className={`rarity-label rarity-${(addon.rarity || '').toLowerCase().replaceAll(' ', '-')}`}>{addon.rarityStatus === 'verified' ? addon.rarity : 'Độ hiếm chưa xác minh'}</span><span>{addon.mechanic}</span></>} className="addon-reference-header" />

    <div className="entity-reference-columns">
      <article className="entity-reference-main">
        <section className="addon-primary-effect">
          <p className="eyebrow">HIỆU ỨNG TRONG TRẬN · {addon.verifiedVersion || 'PHIÊN BẢN CHƯA GHI'}</p>
          <p className="addon-effect-copy"><MechanicText>{addon.effect}</MechanicText></p>
          {metrics.length > 0 && <ul className="addon-modifier-values" aria-label="Số liệu được nêu trong hiệu ứng">{metrics.map((metric, index) => <li key={`${metric}-${index}`}>{metric}</li>)}</ul>}
        </section>

        {(caveat || useCase || advantages.length > 0 || disadvantages.length > 0 || (addon.compatibleWith || []).length > 0) && <section className="addon-practical-section">
          <div className="detail-section-heading"><div><p className="eyebrow">ĐIỀU KIỆN SỬ DỤNG</p><h2>Điều cần cân nhắc</h2></div></div>
          <dl className="addon-practical-list">
            {caveat && <div><dt>Điều kiện và đánh đổi</dt><dd>{caveat}</dd></div>}
            {useCase && <div><dt>Tình huống sử dụng</dt><dd>{useCase}</dd></div>}
            {advantages.length > 0 && <div><dt>Lợi thế được ghi nhận</dt><dd>{advantages.join(' ')}</dd></div>}
            {disadvantages.length > 0 && <div><dt>Giới hạn được ghi nhận</dt><dd>{disadvantages.join(' ')}</dd></div>}
            {(addon.compatibleWith || []).length > 0 && <div><dt>Phối hợp đã ghi nhận</dt><dd>{addon.compatibleWith.join(' · ')}</dd></div>}
          </dl>
        </section>}

        {relatedBuilds.length > 0 && <section className="related-builds-section">
          <div className="detail-section-heading"><div><h2>Build liên quan</h2></div><span>{relatedBuilds.length} gợi ý</span></div>
          <div className="related-build-preview-grid">{relatedBuilds.slice(0, 4).map((build) => <RelatedBuildPreview build={build} key={build.id} />)}</div>
          {relatedBuilds.length > 4 && <a className="text-link related-more-link" href="/builds/">Xem thêm {relatedBuilds.length - 4} build trong Workshop ↗</a>}
        </section>}
        <SourceDisclosure sources={sources} version={addon.verifiedVersion || 'phiên bản chưa ghi'} intro="Hiệu ứng được diễn giải bằng lời văn riêng. Số liệu giữ theo bản ghi và nguồn đối chiếu; trang không tính lại giá trị từ baseline không được nêu." />
      </article>

      <aside className="entity-reference-sidebar">
        <section><p className="eyebrow">KIỂM CHỨNG</p><dl>
          <div><dt>Trạng thái cơ chế</dt><dd>Đối chiếu {addon.verifiedVersion || 'chưa rõ phiên bản'}</dd></div>
          {addon.lastVerifiedAt && <div><dt>Đối chiếu gần nhất</dt><dd>{addon.lastVerifiedAt}</dd></div>}
        </dl></section>
        <a className="text-link" href="/builds/">Mở Build Workshop ↗</a>
      </aside>
    </div>
  </main>;
}
