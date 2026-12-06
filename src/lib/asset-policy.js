// Gameplay ownership is deliberately absent: decisions concern the individual asset.
export const iconTypes = new Set(['perk-icon', 'addon-icon', 'power-icon', 'item-icon', 'item-addon-icon', 'offering-icon', 'status-effect-icon', 'action-icon']);
export const variantPriority = ['user-provided-local', 'official-current', 'official-unlicensed', 'official-alternate', 'official-legacy', 'community', 'original-illustration', 'temporary-functional-fallback'];

export function isUserProvidedLocalAsset(asset) {
  return asset?.sourceType === 'user-provided-local'
    && asset.permissionStatus === 'user-provided-local-unverified'
    && asset.usageStatus === 'user-provided-local-unverified'
    && asset.assetReview?.inclusionAuthority === 'explicit-user-instruction'
    && asset.assetReview?.thirdPartyContent === null
    && asset.availabilityStatus === 'local-file-validated'
    && typeof asset.localPath === 'string'
    && asset.localPath.startsWith('public/DBD/');
}

export function usableIcon(asset) {
  if (!asset || !iconTypes.has(asset.type)) return false;
  // The user provided this local collection and explicitly directed its use.
  // This is an availability decision, not a finding that copyright or license
  // status has been verified.
  if (asset.sourceType === 'user-provided-local') return isUserProvidedLocalAsset(asset);
  // Owner-reported authorization can direct display, but it is not independent
  // evidence that the underlying game or third-party rights are cleared.
  if (asset.usageStatus === 'owner-directed-unverified') {
    return asset.permissionStatus === 'owner-directed-unverified'
      && asset.assetReview?.inclusionAuthority === 'explicit-user-instruction'
      && asset.rightsReview?.outcome === 'user-reported-authorization'
      && asset.rightsReview?.directDisplayInstruction === true;
  }
  if (asset.usageStatus === 'rights-cleared') return Boolean(asset.permissionEvidence?.length || asset.usageReferenceIds?.length);
  if (asset.usageStatus !== 'noncommercial-fan-content-guidance') return false;
  // Existing registrations retain their recorded conditional use. New imports require
  // an asset-specific review; DLC ownership never establishes this decision.
  return asset.assetReview ? asset.assetReview.thirdPartyContent === false && Boolean(asset.permissionEvidence?.length) : Boolean(asset.usageReferenceIds?.includes('bhvr-terms-of-use-fan-content'));
}
