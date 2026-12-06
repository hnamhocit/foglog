import references from '../data/repositories/references.js';
import GameAsset from './GameAsset.jsx';
import GlossaryText from './GlossaryText.jsx';

const sourceLabel = (source) => source?.title || 'Nguồn tham khảo';
const resolveSources = (ids = []) => ids.map((id) => references.find((source) => source.id === id)).filter(Boolean);

function LongLoreStory({ killer, entry, relatedCharacters = [], relatedAddons = [] }) {
  const sources = resolveSources(entry.sourceIds);
  const historicalSources = resolveSources(entry.historicalContext?.sourceIds);
  const tomeEntries = (entry.relatedTomeEntries || [])
    .map((tome) => ({ ...tome, source: references.find((source) => source.id === tome.sourceId) }))
    .filter((tome) => tome.source);
  const hasRelatedRecords = relatedCharacters.length > 0 || relatedAddons.length > 0 || tomeEntries.length > 0;

  return <main id="main-content" className="entity-detail page-width lore-longform">
    <header className="lore-article-hero">
      <GameAsset assetId={killer.backgroundAssetId} decorative fit="cover" className="lore-article-backdrop" />
      <div className="lore-article-portrait-wrap">
        <GameAsset assetId={killer.artwork?.assetId} alt={`${killer.name} — ${killer.localizedName}`} fit="contain" priority className="lore-article-portrait" />
      </div>
      <div className="lore-article-heading">
        <a className="back-link" href="/lore/">← Kho truyện</a>
        <p className="eyebrow">{killer.localizedName || killer.name} · {killer.name}</p>
        <h1>{entry.editorialTitle}</h1>
        <p className="lore-article-hook"><GlossaryText text={entry.openingHook} maxTerms={1} /></p>
        {entry.canonScope && <p className="lore-canon-scope">{entry.canonScope}</p>}
        <p className="lore-reading-time">Bài kể · {entry.readingTimeMinutes} phút</p>
      </div>
    </header>

    <div className="lore-progress" role="progressbar" aria-label="Tiến độ đọc bài" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
      <span data-reading-progress="" />
    </div>

    <div className="lore-reading-layout">
      <aside className="lore-chapter-index" aria-label="Mục lục bài viết">
        <p>Trong câu chuyện</p>
        <nav>
          {entry.historicalContext && <a href="#historical-context">Bối cảnh lịch sử</a>}
          {entry.chapters.map((chapter) => <a href={`#${chapter.id}`} key={chapter.id}>{chapter.title}</a>)}
          {hasRelatedRecords && <a href="#related-records">Dấu vết liên quan</a>}
          {entry.editorialAnalysis && <a href="#editorial-reading">Một cách đọc</a>}
        </nav>
      </aside>

      <article className="lore-article-body reading-content" data-reading-article="">
        {entry.historicalContext && <section id="historical-context" className="lore-history-context">
          <p className="lore-section-kicker">Ngoài canon Dead by Daylight</p>
          <h2>{entry.historicalContext.title}</h2>
          {entry.historicalContext.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          {historicalSources.length > 0 && <div className="lore-inline-sources">Bối cảnh tham khảo: {historicalSources.map((source, index) => <span key={source.id}>{index > 0 ? ' · ' : ''}<a href={source.url} target="_blank" rel="noreferrer">{source.publisher}</a></span>)}</div>}
        </section>}

        {entry.chapters.map((chapter, index) => <section id={chapter.id} className="lore-story-chapter" key={chapter.id}>
          <p className="lore-chapter-number">{String(index + 1).padStart(2, '0')}</p>
          <h2>{chapter.title}</h2>
          {chapter.paragraphs.map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{paragraph}</p>)}
        </section>)}

        {hasRelatedRecords && <section id="related-records" className="lore-related-records">
          <h2>Dấu vết liên quan</h2>
          {relatedCharacters.map(({ character, label, relationship, sourceIds }) => character && <a className="lore-related-character" href={`/lore/${character.slug}/`} key={character.id}>
            <GameAsset assetId={character.artwork?.assetId} alt="" decorative fit="contain" />
            <span><small>{label || 'Nhân vật liên quan'}</small><strong>{character.localizedName || character.name} · {character.name}</strong><span>{relationship}</span></span>
          </a>)}
          {relatedAddons.length > 0 && <div className="lore-artifact-list">
            {relatedAddons.map(({ addon, note }) => <a href={`/addons/${addon.slug}/`} key={addon.id}>
              <GameAsset assetId={addon.assetId} entityId={addon.id} alt="" decorative fit="contain" className="addon-icon-small" frameRarity={addon.rarity} />
              <span><strong>{addon.name}</strong><small>{note}</small></span>
            </a>)}
          </div>}
          {tomeEntries.length > 0 && <ul className="lore-tome-list">{tomeEntries.map((tome) => <li key={tome.sourceId}><a href={tome.source.url} target="_blank" rel="noreferrer">{tome.title}</a><span>{tome.description}</span></li>)}</ul>}
        </section>}

        {entry.editorialAnalysis && <section id="editorial-reading" className="lore-editorial-reading">
          <p className="lore-section-kicker">Diễn giải của FOGLOG</p>
          <h2>{entry.editorialAnalysis.title}</h2>
          {entry.editorialAnalysis.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        </section>}

        <details className="lore-source-notes" id="lore-sources">
          <summary>Nguồn và ghi chú biên tập <span>{sources.length} nguồn</span></summary>
          <p>Bài được kể lại bằng lời văn riêng; phần truyện diễn giải các sự kiện được nguồn ghi nhận, không chép lời thoại. Bối cảnh lịch sử và nhận định biên tập được tách khỏi canon.</p>
          <ul>{sources.map((source) => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{sourceLabel(source)}</a><span>{source.publisher}{source.checkedVersion ? ` · ${source.checkedVersion}` : ''}</span></li>)}</ul>
          <small>Đối chiếu: {entry.verifiedAt} · Dữ liệu game {entry.version}</small>
        </details>
      </article>
    </div>
  </main>;
}

export default function LoreStory({ killer, entry, relatedCharacters, relatedAddons = [] }) {
  if (entry.chapters?.length && entry.editorialTitle) return <LongLoreStory killer={killer} entry={entry} relatedCharacters={relatedCharacters} relatedAddons={relatedAddons} />;

  const sources = resolveSources(entry.sourceIds);
  return <main id="main-content" className="entity-detail page-width">
    <a className="back-link" href="/lore/">← Kho truyện</a>
    <p className="eyebrow">LORE FILE / {killer.origin.toUpperCase()} / {entry.version}</p>
    <h1 className="lore-story-title">{killer.name}<span>{killer.localizedName}</span></h1>
    <div className="lore-story-art"><GameAsset assetId={killer.backgroundAssetId} decorative fit="cover" className="lore-story-bg"/><GameAsset assetId={killer.artwork?.assetId} alt={`${killer.name} — ${killer.localizedName} character portrait`} fit="contain" className="lore-story-portrait"/></div>
    <p className="section-lead reading-content">Bản tóm tắt được biên soạn lại từ các nguồn ở cuối trang; không phải trích dẫn chính thức.</p>
    <div className="lore-chapter"><div><span>01</span><p className="eyebrow">LIFE BEFORE THE FOG · CANON SUMMARY</p></div><div><h2>Trước khi Trial bắt đầu</h2><p className="lore-text reading-content"><GlossaryText text={entry.canonicalSummary} maxTerms={1} /></p></div></div>
    <div className="lore-chapter interpretive"><div><span>02</span><p className="eyebrow">THE ENTITY · EDITORIAL INTERPRETATION</p></div><div><h2>Góc nhìn biên tập</h2><p className="lore-text reading-content">{entry.entityPerspective}</p><p className="classification-note">Đây là cách diễn giải của FOGLOG; chỉ chi tiết được nguồn xác nhận mới được coi là canonical.</p></div></div>
    <section className="source-list"><p className="eyebrow">SOURCES · REVIEWED {entry.verifiedAt}</p>{sources.map((source)=><a href={source.url} target="_blank" rel="noreferrer" key={source.id}>{source.title}<span>↗</span></a>)}</section>
  </main>;
}
