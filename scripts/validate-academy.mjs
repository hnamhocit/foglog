import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'src/data/generated', name), 'utf8'));
const lessons = read('academy-lessons.json');
const glossary = read('gameplay-glossary.json');
const references = read('references.json');
const perks = read('perks.json');
const killers = read('killers.json');
const version = read('game-version.json').supportedVersion;
const search = read('search-index.json');
const errors = [];
const sourceIds = new Set(references.map((item) => item.id));
const perkIds = new Set(perks.map((item) => item.id));
const killerIds = new Set(killers.map((item) => item.id));
const lessonIds = new Set(lessons.map((item) => item.id));
const lessonSlugs = new Set(lessons.map((item) => item.slug));
const glossaryIds = new Set(glossary.map((item) => item.id));
const unique = (records, key, label) => {
  const seen = new Set();
  for (const record of records) {
    if (!record[key]) errors.push(`${label}: missing ${key}`);
    else if (seen.has(record[key])) errors.push(`${label}: duplicate ${key} ${record[key]}`);
    seen.add(record[key]);
  }
};
const checkSources = (record, label) => {
  if (!Array.isArray(record.sourceIds) || !record.sourceIds.length) errors.push(`${label}: missing source IDs`);
  for (const sourceId of record.sourceIds || []) if (!sourceIds.has(sourceId)) errors.push(`${label}: unknown source ${sourceId}`);
};

unique(lessons, 'id', 'Academy lesson');
unique(lessons, 'slug', 'Academy lesson');
unique(glossary, 'id', 'Glossary term');
if (!lessons.length || !glossary.length) errors.push('Academy lesson and glossary datasets must not be empty.');
const requiredSections = ['Getting Started', 'Game Mechanics', 'Survivor Academy', 'Killer Academy', 'Map Knowledge', 'Advanced Strategies'];
for (const section of requiredSections) if (!lessons.some((lesson) => lesson.section === section)) errors.push(`Academy is missing required section ${section}.`);
for (const lesson of lessons) {
  const label = `Academy ${lesson.id}`;
  if (!lesson.title || !lesson.titleEn || !lesson.summary || !lesson.objective || !lesson.practice?.scenario || !lesson.practice?.steps?.length || !lesson.practice?.commonMistake || !lesson.practice?.counterplay) errors.push(`${label}: incomplete learning and practice structure.`);
  if (lesson.verifiedMechanics?.version !== version || !lesson.verifiedMechanics.notes?.length) errors.push(`${label}: missing current-version mechanic notes.`);
  checkSources({ sourceIds: lesson.verifiedMechanics?.sourceIds }, label);
  for (const id of lesson.related?.lessonIds || []) if (!lessonIds.has(id) && !lessonSlugs.has(id)) errors.push(`${label}: unknown related lesson ${id}`);
  for (const id of lesson.related?.perkIds || []) if (!perkIds.has(id)) errors.push(`${label}: unknown related Perk ${id}`);
  for (const id of lesson.related?.killerIds || []) if (!killerIds.has(id)) errors.push(`${label}: unknown related Killer ${id}`);
}
for (const item of glossary) {
  const label = `Glossary ${item.id}`;
  if (!item.term || !item.localizedTerm || !item.category || !item.definition || !item.example) errors.push(`${label}: missing bilingual definition or example.`);
  checkSources(item, label);
  for (const id of item.relatedTerms || []) if (!glossaryIds.has(id)) errors.push(`${label}: unknown related term ${id}`);
  for (const id of item.relatedPerkIds || []) if (!perkIds.has(id)) errors.push(`${label}: unknown related Perk ${id}`);
  for (const id of item.relatedKillerIds || []) if (!killerIds.has(id)) errors.push(`${label}: unknown related Killer ${id}`);
  for (const id of item.relatedLessonIds || []) if (!lessonSlugs.has(id) && !lessonIds.has(id)) errors.push(`${label}: unknown related lesson ${id}`);
}
for (const group of ['Academy', 'Glossary']) if (!search.groups.some((entry) => entry.title === group)) errors.push(`Global search is missing ${group}.`);

console.log(JSON.stringify({ supportedVersion: version, lessons: lessons.length, glossaryTerms: glossary.length, sourceReferences: sourceIds.size, errors }, null, 2));
if (errors.length) process.exitCode = 1;
