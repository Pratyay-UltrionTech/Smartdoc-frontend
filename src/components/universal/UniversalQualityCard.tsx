import type { DocumentQuality, ScriptDetection } from '../../api/universalDocuments'

type QualityCardProps = {
  quality: DocumentQuality
  script?: ScriptDetection | null
}

function Meter({ label, value }: { label: string; value: number }) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div className="udi-meter">
      <div className="udi-meter-head">
        <span>{label}</span>
        <strong>{Math.round(clamped)}%</strong>
      </div>
      <div className="udi-meter-track">
        <div className="udi-meter-fill" style={{ width: `${clamped}%` }} />
      </div>
    </div>
  )
}

export default function UniversalQualityCard({ quality, script }: QualityCardProps) {
  return (
    <section className="udi-quality udi-panel-animate" aria-labelledby="udi-quality-title">
      <div className="udi-section-head udi-quality-head">
        <div>
          <h3 id="udi-quality-title">Document Quality</h3>
          <p>Pre-extraction scan health for blur, lighting, skew, and OCR readiness.</p>
        </div>
        {script ? (
          <span className={`udi-script-badge udi-script-${script.script_type.toLowerCase()}`}>
            {script.script_type}
            <em>{Math.round(script.confidence)}%</em>
          </span>
        ) : null}
      </div>

      <div className="udi-quality-grid">
        <article className="udi-quality-stat">
          <p>Quality Score</p>
          <strong>{Math.round(quality.quality_score)}%</strong>
          <Meter label="Overall" value={quality.quality_score} />
        </article>
        <article className="udi-quality-stat">
          <p>Readability Score</p>
          <strong>{Math.round(quality.readability_score)}%</strong>
          <Meter label="OCR readiness" value={quality.readability_score} />
        </article>
        <article className="udi-quality-stat">
          <p>Rotation Detected</p>
          <strong>{quality.rotation_detected ? 'Yes' : 'No'}</strong>
          <span className="udi-quality-sub">
            {quality.rotation_degrees === 0
              ? 'Upright scan'
              : `${quality.rotation_degrees > 0 ? '+' : ''}${quality.rotation_degrees}° skew estimate`}
          </span>
        </article>
        <article className="udi-quality-stat">
          <p>Handwriting Detected</p>
          <strong>{quality.handwriting_detected ? 'Yes' : 'No'}</strong>
          <span className="udi-quality-sub">
            Blur {Math.round(quality.blur_score)}% · Brightness {Math.round(quality.brightness)}% ·
            Contrast {Math.round(quality.contrast)}%
          </span>
        </article>
      </div>
    </section>
  )
}
