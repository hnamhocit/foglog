export default function SourceDisclosure({ sources = [], version, intro, patchNotes = [], title = 'Nguồn và ghi chú phiên bản' }) {
  if (!sources.length && !patchNotes.length) return null;

  return <details className="entity-source-details">
    <summary>{title}<span>{sources.length} nguồn{version ? ` · ${version}` : ''}</span></summary>
    {intro && <p>{intro}</p>}
    {patchNotes.length > 0 && <div className="entity-patch-links"><strong>Thay đổi liên quan</strong>{patchNotes.map(([label, url]) => <a href={url} target="_blank" rel="noreferrer" key={`${label}-${url}`}>{label} ↗</a>)}</div>}
    {sources.length > 0 && <ul>{sources.map((source) => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a><span>{source.publisher}{source.checkedVersion ? ` · ${source.checkedVersion}` : ''}</span></li>)}</ul>}
  </details>;
}
