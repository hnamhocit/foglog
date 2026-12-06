import { Fragment } from 'react';

const metricPattern = /[+−-]?\d+(?:[.,]\d+)?(?:\/\d+(?:[.,]\d+)?)*(?:\s?(?:%|giây|phút|m(?:ét)?|s\b|lần|token(?:s)?|charge(?:s)?))?/giu;

export function extractMechanicMetrics(value) {
  return [...new Set([...String(value ?? '').matchAll(metricPattern)].map((match) => match[0].trim()).filter(Boolean))];
}

export default function MechanicText({ children }) {
  const text = String(children ?? '');
  const matches = [...text.matchAll(metricPattern)];
  if (!matches.length) return text;

  const parts = [];
  let cursor = 0;
  matches.forEach((match, index) => {
    const start = match.index ?? cursor;
    if (start > cursor) parts.push(text.slice(cursor, start));
    parts.push(<strong className="mechanic-number" key={`${start}-${index}`}>{match[0]}</strong>);
    cursor = start + match[0].length;
  });
  if (cursor < text.length) parts.push(text.slice(cursor));
  return <>{parts.map((part, index) => <Fragment key={index}>{part}</Fragment>)}</>;
}
