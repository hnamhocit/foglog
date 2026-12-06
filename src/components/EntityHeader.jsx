import GameAsset from './GameAsset.jsx';

export default function EntityHeader({
  backHref,
  backLabel,
  entityId,
  assetId,
  alt,
  iconClass,
  priority = false,
  sizes = '128px',
  frameRarity,
  eyebrow,
  name,
  localizedName,
  metadata,
  ownerLabel,
  owner,
  ownerHref,
  context,
  className = '',
}) {
  return <>
    <a className="back-link" href={backHref}>{backLabel}</a>
    <header className={`entity-reference-header ${className}`}>
      <GameAsset entityId={entityId} assetId={assetId} alt={alt} fit="contain" className={`${iconClass} entity-reference-art`} priority={priority} sizes={sizes} frameRarity={frameRarity} />
      <div className="entity-reference-identity">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{name}</h1>
        {localizedName && <p className="local-name">{localizedName}</p>}
        {metadata && <div className="entity-reference-meta">{metadata}</div>}
      </div>
      <div className="entity-reference-owner">
        <span>{ownerLabel}</span>
        {ownerHref ? <a href={ownerHref}><strong>{owner}</strong></a> : <strong>{owner}</strong>}
        {context && <small>{context}</small>}
      </div>
    </header>
  </>;
}
