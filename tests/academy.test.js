import { describe, expect, test } from 'bun:test';
import glossary from '../src/data/repositories/gameplay-glossary.js';
import lessons from '../src/data/repositories/academy-lessons.js';
import { searchContent } from '../src/data/repositories/search-index.js';
import { classifyPracticeSkillCheck, filterGlossary } from '../src/lib/academy.js';

describe('FOGLOG Academy', () => {
  test('publishes sourced lessons and bilingual glossary entries', () => {
    expect(lessons.length).toBeGreaterThanOrEqual(10);
    expect(glossary.length).toBeGreaterThanOrEqual(30);
    expect(lessons.every((lesson) => lesson.verifiedMechanics.version === '10.3.1' && lesson.verifiedMechanics.sourceIds.length > 0)).toBe(true);
    expect(glossary.every((entry) => entry.term && entry.localizedTerm && entry.example && entry.sourceIds.length > 0)).toBe(true);
  });

  test('glossary search ignores Vietnamese accents and filters categories', () => {
    expect(filterGlossary(glossary, 'vong chay').some((entry) => entry.id === 'loop')).toBe(true);
    expect(filterGlossary(glossary, 'kiet suc').some((entry) => entry.id === 'exhausted')).toBe(true);
    expect(filterGlossary(glossary, 'no-such-term', 'Map Knowledge')).toEqual([]);
    expect(filterGlossary(glossary, 'chase', 'Chase').length).toBeGreaterThan(0);
  });

  test('skill check simulator grades the declared Good and Great zones', () => {
    expect(classifyPracticeSkillCheck(288)).toBe('great');
    expect(classifyPracticeSkillCheck(260)).toBe('good');
    expect(classifyPracticeSkillCheck(320)).toBe('miss');
    expect(classifyPracticeSkillCheck(1008)).toBe('great');
  });

  test('global search includes lessons and glossary terms', () => {
    expect(searchContent('generator repair', 10).some((item) => item.href === '/knowledge/academy/repair-and-skill-checks/')).toBe(true);
    expect(searchContent('vong chay', 10).some((item) => item.href === '/knowledge/glossary/#loop')).toBe(true);
  });
});
