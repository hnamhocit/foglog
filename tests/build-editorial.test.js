import { describe, expect, test } from 'bun:test';
import builds from '../src/data/generated/builds.json';
import survivorBuildData from '../src/data/generated/survivor-builds.json';
import perks from '../src/data/generated/perks.json';
import addons from '../src/data/generated/addons.json';

const survivorBuilds = survivorBuildData.records;
const perkById = new Map(perks.map((perk) => [perk.id, perk]));

describe('curated build editorial quality', () => {
  test('publishes only distinct, versioned Killer and Survivor recommendations', () => {
    expect(builds).toHaveLength(25);
    expect(survivorBuilds).toHaveLength(3);
    for (const build of [...builds, ...survivorBuilds]) {
      expect(build.nameEn).toBeTruthy();
      expect(build.version).toBe('10.3.1');
      expect(build.status).toBe('editorial-recommendation');
      expect(build.perkIds).toHaveLength(4);
      expect(new Set(build.perkIds).size).toBe(4);
      expect(build.editorial.perkRationale.map((entry) => entry.perkId)).toEqual(build.perkIds);
      expect(build.editorial.perkRationale.every((entry) => entry.rationale.trim().length > 20)).toBe(true);
      expect(build.editorial.strategy.early).toBeTruthy();
      expect(build.editorial.strategy.mid).toBeTruthy();
      expect(build.editorial.strategy.late).toBeTruthy();
      expect(build.editorial.avoidWhen).toBeTruthy();
      expect(build.editorial.alternatives.length).toBeGreaterThan(0);
      expect(build.sourceIds.length).toBeGreaterThan(0);
      expect(/Bộ thử nghiệm:|Build học cơ chế cho|Ghép ba Perk/.test(`${build.name} ${build.description}`)).toBe(false);
    }
  });

  test('Killer Add-ons belong to the selected Killer and Survivor loadouts use verified Survivor Perks', () => {
    for (const build of builds) {
      expect(build.addonIds).toHaveLength(2);
      for (const id of build.addonIds) expect(addons.find((addon) => addon.id === id)?.killerId).toBe(build.killerId);
    }
    for (const build of survivorBuilds) {
      expect(build.mechanicsStatus).toBe('verified');
      expect(build.itemConfiguration).toBeTruthy();
      for (const id of build.perkIds) expect(perkById.get(id)?.role).toBe('survivor');
    }
  });

  test('documents 10.3.0 changes to Dark Sense and Slippery Meat in Survivor builds', () => {
    const chase = survivorBuilds.find((build) => build.id === 'survivor-build.chase-looping');
    const support = survivorBuilds.find((build) => build.id === 'survivor-build.altruism-team-support');
    expect(chase.description).toContain('Token');
    expect(chase.whyItWorks).toContain('Pallet');
    expect(support.whyItWorks).toContain('65/70/75%');
    expect(support.whyItWorks).toContain('7%');
    expect(support.whyItWorks).toContain('không tăng xác suất tự thoát Hook');
  });

  test('calls out Basic Attack conditions for builds that rely on Surge', () => {
    const deathslinger = builds.find((build) => build.id === 'build.deathslinger.reel-and-hook');
    const houndmaster = builds.find((build) => build.id === 'build.houndmaster.search-to-grab');
    expect(deathslinger.editorial.powerSynergy).toContain('Special Attack');
    expect(deathslinger.editorial.powerSynergy).toContain('Basic Attack');
    expect(houndmaster.editorial.powerSynergy).toContain('Grab của Dog');
    expect(houndmaster.editorial.alternatives[0]).toContain('Deadlock');
  });
});
