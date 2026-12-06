/** Returns a gameplay role only when the record explicitly classifies it or its owner proves it. */
export function getPerkRole(perk) {
  if (!perk) return null;
  if (perk.role === 'survivor' || perk.sourceSurvivor) return 'survivor';
  if (perk.role === 'killer' || perk.sourceKiller) return 'killer';
  return null;
}

export function perksForRole(perks, role) {
  return perks.filter((perk) => getPerkRole(perk) === role);
}
