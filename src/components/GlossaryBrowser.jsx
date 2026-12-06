import { useMemo, useState } from 'react';
import { filterGlossary } from '../lib/academy.js';
import { normalizeSearch } from '../lib/search-normalize.js';

const categoryNames = {
  all: 'Tất cả',
  Chase: 'Truy đuổi',
  Objectives: 'Mục tiêu',
  'Hook & Rescue': 'Hook & cứu người',
  Information: 'Thông tin',
  'Map Knowledge': 'Địa hình',
  'Community Terms': 'Tiếng lóng',
  Endgame: 'Cuối trận',
};

export default function GlossaryBrowser({ entries, perks = [], killers = [], lessons = [], references = [] }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const categories = useMemo(() => ['all', ...new Set(entries.map((entry) => entry.category))], [entries]);
  const matches = useMemo(() => filterGlossary(entries, query, category), [entries, query, category]);
  const normalizedQuery = normalizeSearch(query);
  const perkById = useMemo(() => new Map(perks.map((item) => [item.id, item])), [perks]);
  const killerById = useMemo(() => new Map(killers.map((item) => [item.id, item])), [killers]);
  const lessonBySlug = useMemo(() => new Map(lessons.map((item) => [item.slug, item])), [lessons]);
  const sourceById = useMemo(() => new Map(references.map((item) => [item.id, item])), [references]);

  return <section className="glossary-browser" aria-labelledby="glossary-browser-title">
    <div className="glossary-search-row">
      <label htmlFor="glossary-query">Tìm tiếng Anh, tiếng Việt hoặc nội dung</label>
      <input id="glossary-query" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ví dụ: vòng chạy, aura, 3-gen…" autoComplete="off" />
      <span aria-live="polite">{matches.length} / {entries.length} thuật ngữ</span>
    </div>
    <div className="glossary-categories" role="group" aria-label="Lọc theo chủ đề">
      {categories.map((item) => <button type="button" key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>{categoryNames[item] || item}</button>)}
    </div>
    <div className="glossary-results" aria-live="polite">
      {matches.map((entry) => <article className="glossary-entry" id={entry.id} key={entry.id}>
        <div><p>{categoryNames[entry.category] || entry.category}</p><h2>{entry.term}</h2><strong>{entry.localizedTerm}</strong></div>
        <div className="glossary-entry-copy"><p>{entry.definition}</p><p><b>Ví dụ:</b> {entry.example}</p>{entry.commonMistake && <p><b>Dễ nhầm:</b> {entry.commonMistake}</p>}
          {(entry.relatedTerms?.length || entry.relatedPerkIds?.length || entry.relatedKillerIds?.length || entry.relatedLessonIds?.length) > 0 && <div className="glossary-related">{entry.relatedTerms?.map((id) => { const related = entries.find((item) => item.id === id); return related && <a key={id} href={`#${id}`}>{related.term}</a>; })}{entry.relatedPerkIds?.map((id) => { const perk = perkById.get(id); return perk && <a key={id} href={`/perks/${perk.slug}/`}>Perk · {perk.name}</a>; })}{entry.relatedKillerIds?.map((id) => { const killer = killerById.get(id); return killer && <a key={id} href={`/killers/${killer.slug}/`}>Killer · {killer.name}</a>; })}{entry.relatedLessonIds?.map((id) => { const lesson = lessonBySlug.get(id); return lesson && <a key={id} href={`/knowledge/academy/${lesson.slug}/`}>{lesson.title}</a>; })}</div>}
          <details><summary>Nguồn và trạng thái đối chiếu</summary><p>Cơ chế tham chiếu theo phiên bản 10.3.1. Ví dụ và cách áp dụng là hướng dẫn biên tập FOGLOG.</p>{(entry.sourceIds || []).map((id) => { const source = sourceById.get(id); return source && <a className="glossary-source-link" key={id} href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a>; })}</details>
        </div>
      </article>)}
      {!matches.length && <div className="glossary-empty"><strong>Không tìm thấy thuật ngữ</strong><p>{normalizedQuery ? 'Thử cách viết khác hoặc bỏ bớt một bộ lọc.' : 'Chọn một chủ đề khác để xem các mục từ.'}</p><button type="button" onClick={() => { setQuery(''); setCategory('all'); }}>Xóa bộ lọc</button></div>}
    </div>
  </section>;
}
