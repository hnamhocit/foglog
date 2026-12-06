import GameAsset from './GameAsset.jsx';
import PerkCard from './PerkCard.jsx';
import playstyles from '../data/repositories/survivor-playstyles.js';
import references from '../data/repositories/references.js';

function Sources({ ids = [] }) {
  const items = ids.map((id) => references.find((source) => source.id === id)).filter(Boolean);
  if (!items.length) return <p className="classification-note">Nguồn chi tiết chưa được ghi nhận.</p>;
  return <div className="source-list"><p className="eyebrow">NGUỒN ĐỐI CHIẾU</p>{items.map((source) => <a href={source.url} target="_blank" rel="noreferrer" key={source.id}>{source.title}<span>↗</span></a>)}</div>;
}

function ReleaseDate({ date }) {
  if (!date) return <>Chưa xác minh</>;
  const value = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
  return <time dateTime={date}>{value}</time>;
}

const verificationLabels = {
  artwork: 'Artwork', chapter: 'Chapter', localizedName: 'Tên tiếng Việt', lore: 'Lore', name: 'Tên nhân vật',
  origin: 'Nguồn gốc', playstyles: 'Lối chơi', releaseDate: 'Ngày phát hành', role: 'Vai trò', roster: 'Roster', uniquePerks: 'Perk đặc trưng',
};
const verificationStatuses = {
  verified: 'Đã đối chiếu', unverified: 'Chưa xác minh', 'not-published': 'Chưa công bố',
  'names-verified-mechanics-pending': 'Tên đã đối chiếu · cơ chế đang chờ xác minh',
  'official-summary-paraphrased': 'Tóm lược từ hồ sơ chính thức',
  'source-paraphrased-10.2.2': 'Tóm lược từ dữ liệu game 10.2.2',
  'editorial-classification-based-on-unique-perk-names': 'Phân loại biên tập theo tên Perk',
  'user-provided-local-unverified': 'Ảnh local do người dùng cung cấp · chưa xác minh nguồn gốc',
};

export default function SurvivorDetails({ survivor, uniquePerks = survivor.uniquePerks }) {
  const origin = survivor.origin === 'original' ? 'Original' : 'Licensed';
  const sourceUrls = survivor.sourceProfileUrl ? [survivor.sourceProfileUrl] : [];

  return <main id="main-content" className="detail-page page-width survivor-detail-page">
    <a className="back-link" href="/survivors/">← Survivor roster</a>
    <section className="detail-hero survivor-detail-hero">
      <div className="detail-art survivor-detail-art">
        {survivor.artwork?.assetId
          ? <><GameAsset assetId={survivor.artwork.assetId} alt={`${survivor.name} — character portrait`} fit="contain" className="detail-art-portrait" priority sizes="(max-width: 768px) 90vw, (max-width: 1280px) 38vw, 480px" />{survivor.artwork.sourceType === 'user-provided-local' && <span className="asset-rights-note detail-rights-note" title={survivor.artwork.sourceNote}>Ảnh local do người dùng cung cấp · quyền gốc chưa xác minh</span>}</>
          : <div className="survivor-detail-art-pending"><span aria-hidden="true">///</span><p>Không tìm thấy ảnh chân dung khớp cho nhân vật này trong bộ ảnh local đã cung cấp.</p></div>}
        <span className="detail-art-code">{survivor.chapter} · {origin.toUpperCase()}</span>
      </div>
      <div className="detail-intro"><p className="eyebrow">CHARACTER FILE / SURVIVOR</p><h1>{survivor.name}</h1><p className="detail-name-sub">{origin} Survivor{survivor.availability === 'retired-owner-only' ? ' · legacy, chỉ chơi được nếu đã sở hữu' : ''}</p>
        <div className="detail-meta"><span className="detail-tag">{origin}</span>{survivor.availability === 'retired-owner-only' && <span className="detail-tag">Không còn trong cửa hàng</span>}{survivor.playstyles.map((id) => <span className="detail-tag" key={id}>{playstyles.find((item) => item.id === id)?.name || id}</span>)}</div>
        <dl className="detail-facts"><div><dt>CHAPTER</dt><dd>{survivor.chapter}</dd></div><div><dt>NGÀY PHÁT HÀNH</dt><dd><ReleaseDate date={survivor.releaseDate} /></dd></div><div><dt>GAMEPLAY</dt><dd>Survivor không có Power hoặc chỉ số chiến đấu riêng; khác biệt gameplay đến từ Perks được trang bị.</dd></div></dl>
        <p className="detail-state">Hồ sơ Survivor · dữ liệu roster theo 10.3.1 · xem trạng thái xác minh cho từng phần.</p>
      </div>
    </section>

    <nav className="section-nav" aria-label="Mục trong hồ sơ Survivor">{[['overview','Tổng quan'],['perks','Unique Perks'],['playstyles','Lối chơi'],['beginner','Bắt đầu'],['builds','Builds'],['lore','Lore'],['sources','Nguồn']].map(([id,label]) => <a href={`#${id}`} key={id}>{label}</a>)}</nav>

    <section className="detail-section" id="overview"><div className="section-heading"><div><p className="eyebrow">01 / CHARACTER FILE</p><h2>Tổng quan</h2></div><p className="section-aside">Survivor không có Power riêng. Perks cá nhân có thể được mở cho Survivor khác qua hệ thống Prestige.</p></div>
      <p className="section-lead">{survivor.loreSummary || `${survivor.name} thuộc chapter ${survivor.chapter}. Hồ sơ này ghi nhận character identity và bộ Perk liên quan; không gán chỉ số chiến đấu hoặc năng lực bẩm sinh.`}</p>
      <p className="classification-note">Các nhãn lối chơi bên dưới là gợi ý biên tập dựa trên bộ ba unique Perks của nhân vật. Chúng không phải ưu thế riêng của nhân vật, và mọi Survivor đều có thể dùng các Perk này sau khi được mở khóa.</p>
      <dl className="detail-facts"><div><dt>NGUỒN GỐC</dt><dd>{origin} · {verificationStatuses[survivor.verification.origin] || 'Chưa xác minh'}</dd></div><div><dt>TRẠNG THÁI ROSTER</dt><dd>{survivor.availability === 'retired-owner-only' ? 'Legacy: vẫn chơi được với tài khoản đã sở hữu' : 'Có trong roster'}</dd></div><div><dt>TÊN TIẾNG VIỆT</dt><dd>{survivor.localizedName || 'Tên riêng giữ nguyên; chưa có bản dịch được duyệt'}</dd></div></dl>
    </section>

    <section className="detail-section" id="perks"><div className="section-heading"><div><p className="eyebrow">02 / PERSONAL PERKS</p><h2>Ba unique Perks</h2></div><a className="text-link" href="/perks/">Mở Perk database ↗</a></div>
      <p className="section-lead">Đây là ba Perk được giới thiệu cùng {survivor.name}. Khi được mở khóa qua Prestige, chúng có thể dùng trên Survivor khác.</p>
      <div className="survivor-unique-perks">{uniquePerks.map((perk) => <PerkCard perk={perk} key={perk.id} compact />)}</div>
    </section>

    <section className="detail-section" id="playstyles"><div className="section-heading"><div><p className="eyebrow">03 / EDITORIAL CLASSIFICATION</p><h2>Lối chơi gợi ý</h2></div><span className="editorial-label">Không phải xếp hạng sức mạnh</span></div>
      <div className="survivor-playstyle-list">{survivor.playstyles.map((id) => { const style = playstyles.find((item) => item.id === id); return <article key={id}><h3>{style?.name || id}</h3><p>Tham khảo hướng xây dựng quanh các unique Perks của {survivor.name}. Đây là phân loại biên tập, không phải kỹ năng sẵn có của nhân vật.</p></article>; })}</div>
    </section>

    <section className="detail-section" id="beginner"><div className="section-heading"><div><p className="eyebrow">04 / FIRST TRIAL NOTES</p><h2>Gợi ý cho người mới</h2></div><span className="editorial-label">Hướng dẫn chung cho Survivor</span></div>
      <ul className="survivor-beginner-notes"><li>Giữ một đường rút lui trước khi bắt đầu sửa Generator ở khu vực xa đồng đội.</li><li>Quan sát trạng thái đồng đội và tiến độ mục tiêu trước khi rời vị trí để cứu hoặc hỗ trợ.</li><li>Trang bị Perks theo tình huống bạn muốn học; tên nhân vật không khóa bạn vào một lối chơi.</li></ul>
    </section>

    <section className="detail-section" id="builds"><div className="section-heading"><div><p className="eyebrow">05 / LOADOUTS</p><h2>Builds liên quan</h2></div><a className="button button-secondary" href="/builds/">Mở Loadout Workshop ↗</a></div>
      <p className="classification-note">Build theo lối chơi sẽ xuất hiện khi cơ chế và tính tương thích của các lựa chọn được kiểm chứng. Hiện chưa có build nào được gắn riêng cho nhân vật này.</p>
    </section>

    <section className="detail-section lore-section" id="lore"><div className="section-heading"><div><p className="eyebrow">06 / STORY RECORD</p><h2>Lore archive</h2></div><span className="status-flag status-partial">{survivor.loreSummary ? 'TÓM TẮT CHÍNH THỨC ĐÃ ĐỐI CHIẾU' : 'ĐANG ĐỐI CHIẾU'}</span></div>
      <p className="lore-text">{survivor.loreSummary || `Chưa có bản tóm tắt lore tiếng Việt đã đối chiếu cho ${survivor.name}. FOGLOG sẽ chỉ thêm nội dung sau khi xác nhận từ hồ sơ nhân vật hoặc chapter.`}</p>
      <p className="editorial-label">Tóm tắt được FOGLOG diễn đạt lại. {survivor.verification.lore === 'source-paraphrased-10.2.2' ? 'Nguồn lore là snapshot game data 10.2.2; chi tiết cốt truyện không thay đổi theo patch gameplay đã hỗ trợ.' : 'Nguồn lore là hồ sơ nhân vật chính thức.'}</p>
      <Sources ids={survivor.loreSourceIds} />
      {sourceUrls.map((url) => <p className="classification-note" key={url}>Hồ sơ game data: <a className="text-link" href={url} target="_blank" rel="noreferrer">Mở nguồn hồ sơ ↗</a></p>)}
    </section>

    <section className="detail-section" id="sources"><div className="section-heading"><div><p className="eyebrow">07 / NGUỒN</p><h2>Nguồn & trạng thái</h2></div><span className="editorial-label">Bản dữ liệu {survivor.verifiedVersion} · đối chiếu {survivor.lastVerifiedAt}</span></div>
      <Sources ids={survivor.sourceIds} />
      <p className="classification-note survivor-verification-summary">{Object.entries(survivor.verification).map(([field, status]) => `${verificationLabels[field] || 'Trường dữ liệu khác'}: ${verificationStatuses[status] || 'Chưa xác minh'}`).join(' · ')}.</p>
    </section>
  </main>;
}
