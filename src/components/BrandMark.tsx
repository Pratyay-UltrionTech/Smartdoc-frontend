import { useId } from 'react'

type BrandMarkProps = {
  size?: number
  className?: string
}

/** SmartDoc logo mark: a document with an AI spark on a teal tile. Keep in sync with public/favicon.svg. */
export default function BrandMark({ size = 36, className }: BrandMarkProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const tile = `sd-tile-${uid}`
  const shine = `sd-shine-${uid}`

  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <defs>
        <linearGradient id={tile} x1="2" y1="1" x2="30" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2DD4BF" />
          <stop offset="0.55" stopColor="#0D9488" />
          <stop offset="1" stopColor="#115E59" />
        </linearGradient>
        <radialGradient id={shine} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(8 5) rotate(50) scale(20)">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="32" height="32" rx="9" fill={`url(#${tile})`} />
      <rect width="32" height="32" rx="9" fill={`url(#${shine})`} />

      <path
        d="M10 6.5h7.6l4.4 4.4v12.6a1.5 1.5 0 0 1-1.5 1.5H10a1.5 1.5 0 0 1-1.5-1.5V8A1.5 1.5 0 0 1 10 6.5Z"
        fill="#fff"
      />
      <path d="M17.6 6.5v3.4a1 1 0 0 0 1 1H22" fill="#99F6E4" />
      <path d="M11.5 13.5h4.5M11.5 16.8h7M11.5 20.1h4" stroke="#0F766E" strokeWidth="1.6" strokeLinecap="round" />

      <path
        d="M22.8 15.8c.4 3.3 2.7 5.6 6 6-3.3.4-5.6 2.7-6 6-.4-3.3-2.7-5.6-6-6 3.3-.4 5.6-2.7 6-6Z"
        fill="#CCFBF1"
        stroke={`url(#${tile})`}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** "SmartDoc" wordmark with the accent on "Doc". */
export function BrandWord({ className }: { className?: string }) {
  return (
    <span className={className}>
      Smart<span className="brand-word-accent">Doc</span>
    </span>
  )
}
