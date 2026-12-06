import { useState } from 'react';
import BuildCard from './BuildCard.jsx';
import GameAsset from './GameAsset.jsx';
import KillerRoster from './KillerRoster.jsx';
import SurvivorRoster from './SurvivorRoster.jsx';
import EntityRouletteEntry from './EntityRouletteEntry.jsx';
import archetypes from '../data/repositories/archetypes.js';

const archetypeById = new Map(archetypes.map((item) => [item.id, item.name]));
const difficultyLabels = { Easy: 'Dễ', Moderate: 'Trung bình', Hard: 'Khó', 'Very Hard': 'Rất khó' };

function guideTitle(guide) {
  const line = guide.beginner?.[0] || 'Hướng dẫn thực chiến';
  const lead = line.split(/[;:]/, 1)[0].trim();
  return lead.length > 76 ? `${lead.slice(0, lead.lastIndexOf(' ', 72))}…` : lead;
}

function lorePresentation(entry) {
  const summary = entry.summary || '';
  const sentence = summary.match(/^(.+?[.!?])(?:\s|$)/u)?.[1] || summary;
  const title = sentence.replace(/[.!?]+$/, '').trim();
  const excerpt = summary.slice(sentence.length).trim() || summary;
  return { title, excerpt };
}

function patchCategories(update) {
  const text = `${update.title || ''} ${update.scope || ''} ${update.summary || ''}`.toLocaleLowerCase('vi');
  const categories = [];
  if (/perk/.test(text)) categories.push({ icon: '◈', label: 'Perk' });
  if (/bug|fix|sửa lỗi/.test(text)) categories.push({ icon: '✳', label: 'Sửa lỗi' });
  if (/realm|map|môi trường/.test(text)) categories.push({ icon: '⌖', label: 'Realm & map' });
  return categories.length ? categories : [{ icon: '•', label: 'Patch notes' }];
}

function patchDate(date) {
  if (!date) return null;
  const [year, month, day] = date.split('-');
  return year && month && day ? `${day}.${month}.${year}` : null;
}

export default function HomePage({
  featuredCharacter,
  featuredKillers,
  killerCount,
  featuredSurvivors,
  survivorCount,
  featuredPerks,
  perkCount,
  verifiedPerkCount,
  perkImageCount,
  perkFallbackCount,
  perks,
  addons,
  killerBuilds = [],
  survivorBuilds = [],
  buildKillers = [],
  buildSurvivors = [],
  guideItems,
  guideKillers,
  loreItems,
  updates,
  version,
}) {
  const [loadoutRole, setLoadoutRole] = useState('killer');
  const activeBuilds = (loadoutRole === 'killer' ? killerBuilds : survivorBuilds).slice(0, 3);
  const guideByKillerId = new Map(guideKillers.map((killer) => [killer.id, killer]));
  const buildKillerById = new Map(buildKillers.map((killer) => [killer.id, killer]));
  const buildSurvivorById = new Map(buildSurvivors.map((survivor) => [survivor.id, survivor]));
  const loreStories = loreItems.slice(0, 3).map((entry) => ({ ...entry, ...lorePresentation(entry) }));

  return <main id="main-content">
    <section className="home-hero page-width">
      <div className="hero-copy">
        <p className="eyebrow"><span className="eyebrow-mark" /> DATABASE / GAME VERSION {version.supportedVersion}</p>
        <h1>Đọc hồ sơ.<br /><span>Hiểu cuộc săn.</span></h1>
        <p className="hero-description">Kho tra cứu Killer và Survivor: Perk, vật phẩm, chiến thuật và lore bằng tiếng Việt. Dữ liệu ghi rõ nguồn, phiên bản và phần chưa xác minh.</p>
        <div className="hero-actions"><a className="button button-primary" href="/characters/">Chọn Killer hoặc Survivor <span aria-hidden="true">↗</span></a><EntityRouletteEntry triggerClassName="button button-quiet" triggerLabel="The Entity's Roulette" triggerIcon="⤨" /></div>
        <p className="data-stamp">Đối chiếu {version.verifiedAt} <span>·</span> {killerCount} Killer · {survivorCount} Survivor · {perkCount} Perk · {verifiedPerkCount} Perk đã xác minh cơ chế · {perkImageCount} ảnh icon · {perkFallbackCount} ký hiệu FOGLOG</p>
      </div>
      <article className="feature-panel">
        <GameAsset assetId={featuredCharacter.backgroundAssetId} decorative fit="cover" className="feature-background" />
        <GameAsset assetId={featuredCharacter.artwork?.assetId} alt={`${featuredCharacter.name} character portrait`} fit="contain" priority className="feature-portrait" sizes="(max-width: 900px) 78vw, 44vw" />
        <div className="feature-overlay"><p className="eyebrow">HỒ SƠ NỔI BẬT / {featuredCharacter.origin === 'licensed' ? 'LICENSED' : 'ORIGINAL'}</p><h2>{featuredCharacter.name}</h2><p>{featuredCharacter.localizedName} · {featuredCharacter.powerName}</p><div className="feature-meta"><span>Độ khó: {featuredCharacter.difficulty || 'Chưa xác minh'}</span><span>Chapter: {featuredCharacter.chapter}</span></div><a className="button button-primary" href={`/killers/${featuredCharacter.slug}/`}>Mở hồ sơ <span aria-hidden="true">↗</span></a></div>
        <span className="feature-index">CASE / ARCHIVE OPEN</span>
      </article>
    </section>

    <section className="roster-preview page-width home-role-section" id="featured-killers">
      <div className="section-heading"><div><p className="eyebrow">KILLER / TỐI ĐA 6 HỒ SƠ</p><h2>Những kẻ săn trong sương</h2></div><a className="text-link" href="/killers/">Mở roster Killer ↗</a></div>
      <KillerRoster killers={featuredKillers} totalCount={killerCount} preview />
    </section>

    <section className="roster-preview page-width home-role-section home-survivors" id="featured-survivors">
      <div className="section-heading"><div><p className="eyebrow">SURVIVOR / TỐI ĐA 6 HỒ SƠ</p><h2>Những người còn sống</h2></div><a className="text-link" href="/survivors/">Mở roster Survivor ↗</a></div>
      <SurvivorRoster survivors={featuredSurvivors} totalCount={survivorCount} preview />
    </section>

    <section className="home-columns page-width home-discovery">
      <div className="mini-section"><div className="section-heading"><div><p className="eyebrow">KILLER + SURVIVOR</p><h2>Perk nổi bật</h2></div><a className="text-link" href="/perks/">Tất cả {perkCount} ↗</a></div><div className="compact-list">{featuredPerks.slice(0, 8).map((perk) => <a href={`/perks/${perk.slug}/`} key={perk.id}><GameAsset entityId={perk.id} assetId={perk.assetId} alt={`${perk.name} icon`} fit="contain" className="perk-icon-small"/><span><strong>{perk.name}</strong><small>{perk.role === 'survivor' ? 'Survivor Perk' : 'Killer / General Perk'} · {perk.sourceSurvivor || perk.sourceKiller || 'General'}</small></span><span aria-hidden="true">↗</span></a>)}</div></div>
      <aside className="home-directory-panel"><p className="eyebrow">FOGLOG INDEX</p><h2>Chọn mục tra cứu</h2><p>Dữ liệu đầy đủ nằm ở từng danh mục; các mục nổi bật trên trang này chỉ là phần chọn lọc.</p><div><a href="/killers/">Killer roster ↗</a><a href="/survivors/">Survivor roster ↗</a><a href="/builds/">Build Workshop ↗</a><a href="/updates/">Patch Tracker ↗</a></div></aside>
    </section>

    <section className="content-section page-width home-builds">
      <div className="section-heading"><div><p className="eyebrow">GỢI Ý BIÊN TẬP</p><h2>Loadout nổi bật</h2></div><a className="text-link" href="/builds/">Mở Build Workshop ↗</a></div>
      <div className="home-loadout-toolbar"><p>{loadoutRole === 'survivor' ? 'Gợi ý theo lối chơi; mọi Survivor có thể dùng Perk sau khi mở khóa.' : 'Build được biên tập theo Killer, không phải xếp hạng meta theo thống kê.'}</p><div className="home-role-switch" role="group" aria-label="Chọn vai trò loadout">{[['killer', 'Killer'], ['survivor', 'Survivor']].map(([role, label]) => <button type="button" key={role} className={loadoutRole === role ? 'is-current' : ''} aria-pressed={loadoutRole === role} onClick={() => setLoadoutRole(role)}>{label}</button>)}</div></div>
      {activeBuilds.length > 0
        ? <div className="home-build-grid">{activeBuilds.map((build) => <BuildCard key={build.id} variant="compact" build={build} killer={buildKillerById.get(build.killerId)} survivor={buildSurvivorById.get(build.displaySurvivorId)} perks={perks} addons={addons} />)}</div>
        : <p className="home-build-empty">Chưa có build biên tập cho vai trò này.</p>}
      <p className="section-caption">Gợi ý dựa trên Perk đã đối chiếu với game {version.supportedVersion}; không đại diện cho thống kê meta.</p>
    </section>

    <section className="content-section page-width home-updates">
      <div className="section-heading"><div><p className="eyebrow">PATCH TRACKER</p><h2>Những lần thay đổi gần đây</h2></div><a className="text-link" href="/updates/">Mở Patch Tracker ↗</a></div>
      {updates[0] && <div className="home-patch-layout">
        <article className="home-patch-latest"><div className="home-patch-latest-top"><span>Bản ghi mới nhất</span><strong>{updates[0].id}</strong></div><p className="home-patch-date">{updates[0].dateMeaning === 'Patch notes published' && patchDate(updates[0].date) ? `Ghi chú công bố · ${patchDate(updates[0].date)}` : patchDate(updates[0].date) || 'Ngày công bố chưa xác minh'}</p><div className="home-patch-categories">{patchCategories(updates[0]).map((category) => <span key={category.label}><i aria-hidden="true">{category.icon}</i>{category.label}</span>)}</div><a className="text-link" href="/updates/">Đọc thay đổi đã đối chiếu ↗</a></article>
        <ol className="home-patch-timeline">{updates.slice(1, 3).map((update) => <li key={update.id}><a href="/updates/"><time>{patchDate(update.date) || 'Ngày chưa xác minh'}</time><div><strong>{update.id}</strong><span>{update.title}</span></div><div className="home-patch-categories">{patchCategories(update).map((category) => <span key={category.label}><i aria-hidden="true">{category.icon}</i>{category.label}</span>)}</div></a></li>)}</ol>
      </div>}
    </section>

    <section className="content-section page-width home-guides">
      <div className="section-heading"><div><p className="eyebrow">FIELD GUIDES</p><h2>Hướng dẫn thực chiến</h2></div><a className="text-link" href="/killers/">Khám phá hồ sơ ↗</a></div>
      <div className="home-guide-grid">{guideItems.slice(0, 3).map((guide) => { const killer = guideByKillerId.get(guide.killerId); if (!killer) return null; const playstyle = (killer.archetypes || []).slice(0, 2).map((id) => archetypeById.get(id)).filter(Boolean).join(' · '); const description = guide.beginner?.[1] || guide.intermediate?.[0] || ''; return <a className="home-guide-card" href={`/killers/${killer.slug}/#how-to-play`} key={guide.killerId}>
        <div className="home-guide-card-art"><GameAsset entityId={killer.id} assetId={killer.artwork?.assetId} alt={`${killer.name} character artwork`} fit="contain" className="home-guide-artwork" sizes="(max-width: 720px) 92vw, (max-width: 1000px) 46vw, 31vw"/><span>{killer.name}</span></div>
        <div className="home-guide-card-copy"><small>Hướng dẫn · {guide.version}</small><h3>{guideTitle(guide)}</h3><p>{description}</p><div className="home-guide-meta"><span>{difficultyLabels[killer.difficulty] || 'Độ khó chưa xác minh'}</span>{playstyle && <span>{playstyle}</span>}</div></div>
      </a>; })}</div>
    </section>

    <section className="content-section page-width home-lore">
      <div className="section-heading"><div><p className="eyebrow">LORE ARCHIVE</p><h2>Hồ sơ còn sót lại</h2></div><a className="text-link" href="/lore/">Mở Lore Archive ↗</a></div>
      <div className="home-lore-grid">{loreStories[0] && <a className="home-lore-feature" href={loreStories[0].href}><GameAsset entityId={loreStories[0].entityId} assetId={loreStories[0].assetId} alt={`${loreStories[0].name} portrait`} fit="contain" className="home-lore-art" sizes="(max-width: 720px) 92vw, 60vw"/><div className="home-lore-copy"><small>{loreStories[0].role === 'survivor' ? 'SURVIVOR FILE' : 'KILLER FILE'}</small><h3>{loreStories[0].title}</h3><strong>{loreStories[0].name}</strong><p>{loreStories[0].excerpt}</p></div></a>}
        <div className="home-lore-support">{loreStories.slice(1, 3).map((entry) => <a className="home-lore-support-card" href={entry.href} key={entry.id}><GameAsset entityId={entry.entityId} assetId={entry.assetId} alt={`${entry.name} portrait`} fit="contain" className="home-lore-art" sizes="(max-width: 720px) 92vw, 30vw"/><div><small>{entry.role === 'survivor' ? 'SURVIVOR FILE' : 'KILLER FILE'}</small><h3>{entry.title}</h3><strong>{entry.name}</strong><p>{entry.excerpt}</p></div></a>)}</div>
      </div>
    </section>
  </main>;
}
