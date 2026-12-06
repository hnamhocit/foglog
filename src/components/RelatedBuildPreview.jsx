import killers from '../data/repositories/killers.js';
import survivors from '../data/repositories/survivors.js';
import perks from '../data/repositories/perks.js';
import GameAsset from './GameAsset.jsx';

export default function RelatedBuildPreview({ build }) {
  const isSurvivor = build.role === 'survivor' || Boolean(build.survivorId);
  const character = isSurvivor
    ? survivors.find((item) => item.id === build.survivorId)
    : killers.find((item) => item.id === build.killerId);
  const loadoutPerks = (build.perkIds || []).map((id) => perks.find((item) => item.id === id)).filter(Boolean).slice(0, 4);

  return <a className="related-build-preview" href={`/builds/#${build.slug}`}>
    <GameAsset assetId={character?.artwork?.assetId} alt="" decorative fit="contain" className="related-build-portrait" sizes="64px" />
    <span className="related-build-copy">
      <small>{isSurvivor ? 'SURVIVOR' : 'KILLER'}{build.difficulty ? ` · ${build.difficulty}` : ''}</small>
      <strong>{build.name}</strong>
      <span>{character?.name || (isSurvivor ? build.survivorName : build.killerName) || 'Nhân vật chưa xác định'} · {build.category || 'Gợi ý biên tập'}</span>
    </span>
    {loadoutPerks.length > 0 && <span className="related-build-perks">
      {loadoutPerks.map((perk) => <GameAsset key={perk.id} entityId={perk.id} assetId={perk.assetId} alt="" decorative fit="contain" className="related-build-perk-icon" sizes="40px" />)}
      <span className="sr-only">Perks: {loadoutPerks.map((perk) => perk.name).join(', ')}</span>
    </span>}
    <span className="related-build-arrow" aria-hidden="true">↗</span>
  </a>;
}
