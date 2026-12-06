export default function ArtworkFallback({ label = 'Ảnh nhân vật chưa được cấp phép', compact = false }) {
  return (
    <div className={`artwork-fallback${compact ? ' artwork-fallback-compact' : ''}`} role="img" aria-label={label}>
      <span className="fallback-mark" aria-hidden="true"><i /><i /><i /></span>
      <span className="fallback-copy">{label}</span>
    </div>
  );
}
