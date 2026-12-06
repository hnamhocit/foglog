import BuildCard from './BuildCard.jsx';

export default function SurvivorBuildLibrary({ builds = [], survivors = [], perks = [], references = [] }) {
  const survivorById = new Map(survivors.map((survivor) => [survivor.id, survivor]));
  return <section className="detail-section survivor-build-library" aria-labelledby="survivor-build-library-title">
    <div className="section-heading"><div><p className="eyebrow">SURVIVOR / CURATED FIELD LOADOUTS</p><h2 id="survivor-build-library-title">Survivor <span>builds</span></h2></div><p className="section-aside">Bộ gợi ý theo mục tiêu, không phải xếp hạng meta. Mỗi build nêu điều kiện, điểm yếu và lựa chọn thay thế.</p></div>
    {builds.length ? <div className="build-card-grid">{builds.map((build) => <BuildCard key={build.id} build={build} survivor={survivorById.get(build.displaySurvivorId)} perks={perks} references={references} />)}</div> : <p className="muted-note">Chưa có Survivor build nào được xuất bản.</p>}
  </section>;
}
