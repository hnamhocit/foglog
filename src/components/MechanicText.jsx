import { Fragment } from 'react';
import { findGlossaryTerms, GlossaryTip } from './GlossaryText.jsx';

const metricPattern = /[+−-]?\d+(?:[.,]\d+)?(?:\/\d+(?:[.,]\d+)?)*(?:\s?(?:%|giây|phút|m(?:ét)?|s\b|lần|token(?:s)?|charge(?:s)?))?/giu;

export function extractMechanicMetrics(value) {
  return [...new Set([...String(value ?? '').matchAll(metricPattern)].map((match) => match[0].trim()).filter(Boolean))];
}

export default function MechanicText({ children }) {
  const text = String(children ?? '');
  const matches = [...text.matchAll(metricPattern)];
  const ranges = [
    ...matches.map((match, index) => ({ type: 'metric', start: match.index ?? 0, end: (match.index ?? 0) + match[0].length, value: match[0], key: `metric-${index}` })),
    ...findGlossaryTerms(text, 1).map((term) => ({ type: 'glossary', start: term.start, end: term.end, value: term, key: `term-${term.id}` })),
  ].sort((a, b) => a.start - b.start);
  if (!ranges.length) return text;
  const parts = [];
  let cursor = 0;
  for (const range of ranges) {
    if (range.start < cursor) continue;
    if (range.start > cursor) parts.push(text.slice(cursor, range.start));
    parts.push(range.type === 'metric'
      ? <strong className="mechanic-number" key={range.key}>{range.value}</strong>
      : <GlossaryTip key={range.key} id={range.value.id} label={range.value.label} />);
    cursor = range.end;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return <>{parts.map((part, index) => <Fragment key={index}>{part}</Fragment>)}</>;
}
