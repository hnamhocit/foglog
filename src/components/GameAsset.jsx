import { iconTypes } from '../lib/asset-policy.js';
import assets from '../data/repositories/runtime-assets.js';
import functionalIcons from '../data/repositories/functional-icons.js';
import FunctionalIcon from './FunctionalIcon.jsx';

const assetById = new Map(assets.filter((asset) => asset.availabilityStatus !== 'local-source-missing').map((asset) => [asset.id, asset]));
const iconByEntityId = new Map();
for (const asset of assets) {
  if (iconTypes.has(asset.type) && asset.renderAllowed && !iconByEntityId.has(asset.entityId)) iconByEntityId.set(asset.entityId, asset);
}
const localDbdByEntityId = new Map();
for (const asset of assets) {
  if (asset.sourceType === 'user-provided-local' && asset.renderAllowed && !localDbdByEntityId.has(asset.entityId)) localDbdByEntityId.set(asset.entityId, asset);
}

export default function GameAsset({ assetId, entityId, alt, className = '', fit = 'cover', priority = false, showCredit = false, decorative = false, sizes, frameRarity }) {
  // A current local DBD match takes precedence over older remote/placeholder
  // registrations for the same stable gameplay ID. No filename scan happens in
  // the browser; this map is built from the generated runtime manifest.
  const registeredAsset = localDbdByEntityId.get(entityId) || assetById.get(assetId) || iconByEntityId.get(entityId);
  const isGameplayIcon = iconTypes.has(registeredAsset?.type);
  const asset = isGameplayIcon && !registeredAsset.renderAllowed ? undefined : registeredAsset;
  const iconName = functionalIcons.entityIcons[entityId || asset?.entityId];
  const assetSrc = asset?.localPath
    ? `/${asset.localPath.replace(/^public\/?/, '').replace(/^\//, '')}`
    : asset?.remoteUrl;
  const portraitTypes = asset?.type === 'killer-portrait' || asset?.type === 'survivor-portrait';
  const responsiveWidths = isGameplayIcon ? [64, 128] : portraitTypes ? [64, 128, 320, 480, 640] : [];
  const responsivePrefix = asset?.responsivePrefix?.replace(/^public\/?/, '').replace(/^\//, '');
  const srcSet = responsivePrefix && asset?.width
    ? [...responsiveWidths.filter((width) => asset.width > width).map((width) => `/${responsivePrefix}-${width}.webp ${width}w`), `${assetSrc} ${asset.width}w`].join(', ')
    : undefined;
  const label = decorative ? '' : (alt || asset?.altText || 'Hình ảnh game Dead by Daylight');
  const iconSizes = className.includes('large') ? '128px'
    : className.includes('small') ? '64px'
      : className.includes('power-icon') ? '96px'
        : className.includes('perk-icon') || className.includes('addon-icon') ? '80px'
          : '72px';
  const iconFrame = isGameplayIcon || /(?:perk|addon)-icon/.test(className) || /(?:perk|add-on) icon/i.test(alt || '');
  const rarityClass = frameRarity ? ` game-asset-rarity rarity-${frameRarity.toLowerCase().replaceAll(' ', '-')}` : '';
  const classes = `game-asset game-asset-${fit}${className ? ` ${className}` : ''}${iconFrame ? ' game-asset-icon' : ''}${rarityClass}${asset ? '' : ' game-asset-missing'}${iconName ? ' game-asset-functional' : ''}`;

  return <span className={classes} data-game-asset={asset?.id || ''} data-functional-icon={iconName || ''}>
    {asset ? <img data-asset-image src={assetSrc} srcSet={srcSet} sizes={sizes || (isGameplayIcon ? iconSizes : portraitTypes ? '(max-width: 640px) 80vw, 360px' : undefined)} width={asset.width || undefined} height={asset.height || undefined} alt={label} style={{ objectPosition: asset.cropPosition || 'center' }} loading={priority ? 'eager' : 'lazy'} decoding="async" fetchPriority={priority ? 'high' : 'auto'} /> : null}
    <span className="game-asset-fallback" hidden={Boolean(asset)} role={decorative ? undefined : 'img'} aria-label={iconName ? `${label} — biểu tượng gameplay nguyên bản FOGLOG` : iconFrame ? `${label} — chưa có icon` : label}>
      {iconName ? <FunctionalIcon name={iconName} /> : iconFrame ? (!decorative && <span className="asset-icon-missing" aria-hidden="true">ICON<br/>THIẾU</span>) :
      <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M11 7 5 40M24 5l-5 38M37 8l-6 31" /></svg>}
    </span>
    {showCredit && asset?.sourceUrl && <a className="asset-credit" href={asset.sourceUrl} target="_blank" rel="noreferrer">{asset.attribution} ↗</a>}
    {showCredit && asset && !asset.sourceUrl && <span className="asset-credit" title={asset.sourceNote || asset.usageNote}>{asset.attribution}</span>}
  </span>;
}
