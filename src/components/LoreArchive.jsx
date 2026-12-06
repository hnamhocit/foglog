import references from '../data/repositories/references.js';
import GameAsset from './GameAsset.jsx';

export default function LoreArchive({ killers, entries }) {
  const featuredEntry = entries.find((entry) => entry.killerId === 'killer.oni' && entry.chapters?.length)
    || entries.find((entry) => entry.chapters?.length && entry.editorialTitle);
  const featuredKiller = killers.find((killer) => killer.id === featuredEntry?.killerId);
  const longformCount = entries.filter((entry) => entry.chapters?.length && entry.editorialTitle).length;

  return <main id="main-content" className="directory-page page-width">
    <div className="page-title-row">
      <div>
        <p className="eyebrow">ARCHIVE / CANON & INTERPRETATION</p>
        <h1>Lore <span>Archive</span></h1>
        <p className="page-lead">Các bản kể tiếng Việt do FOGLOG biên soạn. Canon, bối cảnh lịch sử và diễn giải được phân biệt rõ.</p>
      </div>
      <div className="directory-count">
        <strong>{entries.length}</strong>
        <span>STORY FILES</span>
        <small>{longformCount} / {killers.length} bài kể theo chương</small>
      </div>
    </div>

    {featuredEntry && featuredKiller && <article className="lore-featured-story">
      <a className="lore-featured-art" href={`/lore/${featuredKiller.slug}/`} tabIndex={-1} aria-hidden="true">
        <GameAsset assetId={featuredKiller.backgroundAssetId} decorative fit="cover" className="lore-featured-bg" />
        <GameAsset assetId={featuredKiller.artwork?.assetId} alt="" decorative fit="contain" className="lore-featured-portrait" />
      </a>
      <div className="lore-featured-copy">
        <p className="eyebrow">BÀI KỂ DÀI · {featuredKiller.name}</p>
        <h2><a href={`/lore/${featuredKiller.slug}/`}>{featuredEntry.editorialTitle}</a></h2>
        <p>{featuredEntry.shortSummary || featuredEntry.openingHook}</p>
        <span className="lore-reading-time">{featuredEntry.readingTimeMinutes} phút đọc · Canon và diễn giải được tách riêng</span>
        <a className="text-link" href={`/lore/${featuredKiller.slug}/`}>Đọc câu chuyện ↗</a>
      </div>
    </article>}

    <div className="lore-index-grid">
      {killers.map((killer, index) => {
        const entry = entries.find((item) => item.killerId === killer.id);
        return <article className={`lore-index-entry${entry ? '' : ' is-unavailable'}`} id={killer.slug} key={killer.id}>
          <div className="lore-index-art">
            <GameAsset assetId={killer.backgroundAssetId} decorative fit="cover" className="lore-index-bg" />
            <GameAsset assetId={killer.artwork?.assetId} alt={`${killer.name} — ${killer.localizedName} portrait`} fit="contain" className="lore-index-portrait" />
            <span>FILE {String(index + 1).padStart(2, '0')}</span>
          </div>
          <div className="lore-index-copy">
            <p className="eyebrow">{killer.origin.toUpperCase()} · {killer.name}</p>
            <h2>{killer.localizedName}</h2>
            {entry ? <>
              <p>{entry.shortSummary || entry.canonicalSummary.slice(0, 245)}{entry.shortSummary ? '' : '…'}</p>
              <span className="status-flag status-partial">{entry.chapters?.length ? 'BÀI KỂ DÀI' : 'BẢN TÓM TẮT BIÊN TẬP'}</span>
              <a className="text-link" href={`/lore/${killer.slug}/`}>Mở câu chuyện ↗</a>
            </> : <>
              <p>Lore chưa được biên tập và đối chiếu nguồn cho bản ghi này.</p>
              <span className="status-flag">CHƯA CÓ ENTRY</span>
              <a className="text-link" href={`/killers/${killer.slug}/`}>Xem trạng thái hồ sơ ↗</a>
            </>}
          </div>
        </article>;
      })}
    </div>

    <div className="source-list">
      <p className="eyebrow">LORE REFERENCE POLICY</p>
      <p>Canon được kể lại bằng văn bản gốc tiếng Việt; diễn giải và bối cảnh lịch sử được ghi riêng, không trình bày như sự kiện trong game.</p>
      {references.filter((item) => item.kind === 'lore').slice(0, 3).map((source) => <a href={source.url} target="_blank" rel="noreferrer" key={source.id}>{source.title}<span>↗</span></a>)}
    </div>
  </main>;
}
