import type { CSSProperties, MouseEvent, ReactNode, RefObject } from 'react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import ultrionLogo from '../assets/ultrion-tech.png'
import BrandMark, { BrandWord } from '../components/BrandMark'
import './HeroPage.css'

type IconItem = { title: string; text: string; icon: ReactNode }

const PROBLEMS = [
  'Manual data extraction and verification.',
  'Information scattered across multiple documents.',
  'Difficulty identifying discrepancies and missing information.',
  'Limited visibility into document processing and approvals.',
]

const CAPABILITIES: IconItem[] = [
  {
    title: 'Intelligent Extraction',
    text: 'Extract structured information from PDFs, scanned files and business documents.',
    icon: (
      <>
        <path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20V3.5Z" />
        <path d="M14 3.5V8h4M10 12h5M10 15.5h5" strokeLinecap="round" />
        <path d="M3.5 9v-3a1 1 0 0 1 1-1M3.5 15v3a1 1 0 0 0 1 1" strokeLinecap="round" />
      </>
    ),
  },
  {
    title: 'Document Management',
    text: 'Organise, store, search and retrieve documents in a centralised workspace.',
    icon: (
      <path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l1.5 2H19a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5v-10Z" />
    ),
  },
  {
    title: 'Ask Your Documents',
    text: 'Get answers from document content using natural language.',
    icon: (
      <>
        <path d="M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2H11l-4 3.5V16h-.5a2 2 0 0 1-2-2V6.5Z" strokeLinejoin="round" />
        <path d="M9.5 9a2.5 2.5 0 1 1 3.4 2.3c-.5.2-.9.7-.9 1.2" strokeLinecap="round" />
      </>
    ),
  },
  {
    title: 'Document Comparison',
    text: 'Compare documents, identify differences and highlight discrepancies.',
    icon: (
      <>
        <rect x="3.5" y="4.5" width="7" height="15" rx="1.2" />
        <rect x="13.5" y="4.5" width="7" height="15" rx="1.2" />
        <path d="M6 9h2M6 12h2M16 9h2M16 12h2M16 15h2" strokeLinecap="round" />
      </>
    ),
  },
  {
    title: 'Human-in-the-Loop Validation',
    text: 'Review extracted information, correct discrepancies and approve results.',
    icon: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 19a5.5 5.5 0 0 1 11 0" strokeLinecap="round" />
        <path d="m15 12 2 2 4-4.5" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  {
    title: 'Audit & Traceability',
    text: 'Track document activities, validation decisions and processing history.',
    icon: (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 7.5V12l3 2" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
]

const STEPS: IconItem[] = [
  {
    title: 'Upload',
    text: 'Upload your business documents securely.',
    icon: <path d="M12 16V5M7.5 9.5 12 5l4.5 4.5M5 19h14" strokeLinecap="round" strokeLinejoin="round" />,
  },
  {
    title: 'Extract',
    text: 'AI identifies and extracts relevant information.',
    icon: (
      <path
        d="M12 4.5 13.6 9l4.4 1.5-4.4 1.6L12 16.5l-1.6-4.4L6 10.5 10.4 9 12 4.5ZM18 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z"
        strokeLinejoin="round"
      />
    ),
  },
  {
    title: 'Validate',
    text: 'Review and verify extracted information with human oversight.',
    icon: <path d="m6 12.5 4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />,
  },
  {
    title: 'Manage & Act',
    text: 'Search, compare, query and use structured information for business workflows.',
    icon: (
      <>
        <circle cx="10.5" cy="10.5" r="5.5" />
        <path d="m15 15 4.5 4.5" strokeLinecap="round" />
      </>
    ),
  },
]

const INDUSTRIES: IconItem[] = [
  {
    title: 'Insurance & Claims',
    text: 'Claim forms, policies, assessments and supporting evidence processed with consistency.',
    icon: (
      <path d="M12 3.5 19 6v5.5c0 4.4-3 7.8-7 9-4-1.2-7-4.6-7-9V6l7-2.5Z" strokeLinejoin="round" />
    ),
  },
  {
    title: 'Healthcare',
    text: 'Medical records, referrals and reports organised and searchable in one place.',
    icon: (
      <>
        <rect x="4" y="4" width="16" height="16" rx="3" />
        <path d="M12 8.5v7M8.5 12h7" strokeLinecap="round" />
      </>
    ),
  },
  {
    title: 'Banking & Finance',
    text: 'Statements, KYC files and loan documents extracted, compared and validated.',
    icon: (
      <>
        <path d="M3.5 9.5 12 4.5l8.5 5" strokeLinejoin="round" />
        <path d="M5.5 10v7M10 10v7M14 10v7M18.5 10v7M3.5 19.5h17" strokeLinecap="round" />
      </>
    ),
  },
  {
    title: 'Legal & Compliance',
    text: 'Contracts and regulatory filings reviewed for differences and missing clauses.',
    icon: (
      <>
        <path d="M12 4v16M7 20h10M5 7.5h14" strokeLinecap="round" />
        <path d="m5 7.5-2.5 6a2.5 2.5 0 0 0 5 0L5 7.5ZM19 7.5l-2.5 6a2.5 2.5 0 0 0 5 0L19 7.5Z" strokeLinejoin="round" />
      </>
    ),
  },
]

const TRUST_POINTS = [
  'Human oversight for critical validation.',
  'Traceable document processing and review activities.',
  'Structured information extraction.',
  'Role-based access and controlled workflows.',
  'Enterprise-oriented deployment and integration capabilities.',
]

const EXTRACTED_FIELDS = [
  { label: 'Invoice no.', value: 'INV-20481', confidence: '99%' },
  { label: 'Vendor', value: 'Northwind Supply Co.', confidence: '98%' },
  { label: 'Total amount', value: '$48,250.00', confidence: '97%' },
  { label: 'Due date', value: '15 Jan 2027', confidence: '96%' },
]

const CYCLE_WORDS = ['extraction', 'understanding', 'validation', 'management']

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      {children}
    </svg>
  )
}

function BrandLogo() {
  return (
    <span className="hero-logo">
      <BrandMark className="hero-logo-mark" size={36} />
      <BrandWord className="hero-logo-word" />
    </span>
  )
}

/** Adds `is-visible` to every `[data-reveal]` element once it scrolls into view. */
function useScrollReveal(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'))
    if (!('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-visible'))
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
    )
    targets.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [rootRef])
}

function CyclingSubtitle() {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => setIndex((i) => (i + 1) % CYCLE_WORDS.length), 1800)
    return () => window.clearInterval(id)
  }, [])

  const word = (i: number) => (
    <span className={`hero-cycle${i === index ? ' is-active' : ''}`}>{CYCLE_WORDS[i]}</span>
  )

  return (
    <p className="hero-sub" data-reveal>
      From {word(0)} to {word(1)}, {word(2)} and {word(3)}.
    </p>
  )
}

function HeroVisual() {
  return (
    <div className="hero-visual" aria-hidden>
      <div className="hero-doc">
        <div className="hero-doc-head">
          <span className="hero-doc-dot" />
          <span className="hero-doc-dot" />
          <span className="hero-doc-dot" />
          <span className="hero-doc-name">invoice_northwind.pdf</span>
        </div>
        <div className="hero-doc-body">
          <div className="hero-doc-lines">
            <span style={{ width: '46%' }} className="is-strong" />
            <span style={{ width: '72%' }} />
            <span style={{ width: '64%' }} />
            <span style={{ width: '80%' }} />
            <span style={{ width: '38%' }} className="is-strong" />
            <span style={{ width: '70%' }} />
            <span style={{ width: '58%' }} />
            <span style={{ width: '76%' }} />
            <span style={{ width: '52%' }} />
          </div>
          <span className="hero-scan" />
        </div>
      </div>

      <div className="hero-fields">
        <p className="hero-fields-title">
          <span className="hero-live-dot" /> Extracted fields
        </p>
        <ul>
          {EXTRACTED_FIELDS.map((field, i) => (
            <li key={field.label} style={{ '--i': i } as CSSProperties}>
              <span className="hero-field-label">{field.label}</span>
              <span className="hero-field-value">{field.value}</span>
              <span className="hero-field-conf">{field.confidence}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="hero-chat">
        <p className="hero-chat-q">When is this invoice due?</p>
        <p className="hero-chat-a">
          <span className="hero-chat-spark">
            <Icon>
              <path
                d="M12 4.5 13.6 9l4.4 1.5-4.4 1.6L12 16.5l-1.6-4.4L6 10.5 10.4 9 12 4.5Z"
                strokeLinejoin="round"
              />
            </Icon>
          </span>
          Due on <strong>15 Jan 2027</strong>, net 30 terms.
        </p>
      </div>

      <div className="hero-badge">
        <Icon>
          <path d="m6 12.5 4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
        </Icon>
        Validated by reviewer
      </div>
    </div>
  )
}

/** Tracks the pointer so cards can paint a spotlight under it. */
function trackSpotlight(event: MouseEvent<HTMLElement>) {
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--mx', `${event.clientX - rect.left}px`)
  event.currentTarget.style.setProperty('--my', `${event.clientY - rect.top}px`)
}

export default function HeroPage() {
  const { user } = useAuth()
  const pageRef = useRef<HTMLDivElement>(null)
  const [scrolled, setScrolled] = useState(false)

  useScrollReveal(pageRef)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const ctaTo = user ? '/' : '/login'
  const ctaLabel = user ? 'Open workspace' : 'Login to SmartDoc'

  return (
    <div className="hero-page" ref={pageRef}>
      <div className="hero-backdrop" aria-hidden>
        <span className="hero-glow hero-glow--a" />
        <span className="hero-glow hero-glow--b" />
        <span className="hero-glow hero-glow--c" />
        <span className="hero-grid" />
      </div>

      <header className={`hero-nav${scrolled ? ' is-scrolled' : ''}`}>
        <div className="hero-nav-inner">
          <Link to="/welcome" className="hero-nav-brand" aria-label="SmartDoc home">
            <BrandLogo />
          </Link>
          <nav className="hero-nav-links" aria-label="Sections">
            <a href="#platform">Platform</a>
            <a href="#how-it-works">How it works</a>
            <a href="#industries">Industries</a>
            <a href="#trust">Trust</a>
          </nav>
          <Link to={ctaTo} className="hero-btn hero-btn--primary hero-btn--sm">
            {user ? 'Open workspace' : 'Login'}
          </Link>
        </div>
      </header>

      <main>
        {/* Section 01 · Hero */}
        <section className="hero-section hero-intro">
          <div className="hero-intro-copy">
            <p className="hero-eyebrow" data-reveal>
              <span className="hero-live-dot" />
              AI-powered document intelligence
            </p>
            <h1 className="hero-title" data-reveal>
              Turn Documents into <span className="hero-gradient-text">Business Intelligence.</span>
            </h1>
            <CyclingSubtitle />
            <p className="hero-lead" data-reveal>
              SmartDoc AI transforms how businesses work with documents. Extract critical information,
              understand complex content, compare documents, and manage everything in one intelligent
              workspace.
            </p>
            <div className="hero-actions" data-reveal>
              <Link to={ctaTo} className="hero-btn hero-btn--primary">
                {ctaLabel}
                <Icon>
                  <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </Icon>
              </Link>
              <a href="#platform" className="hero-btn hero-btn--ghost">
                Explore Platform
              </a>
            </div>
          </div>
          <HeroVisual />
          <a href="#problem" className="hero-scroll-cue" aria-label="Scroll to next section">
            <span />
          </a>
        </section>

        {/* Section 02 · The problem */}
        <section id="problem" className="hero-section hero-problem">
          <div className="hero-section-head" data-reveal>
            <p className="hero-kicker">The problem</p>
            <h2>
              Documents hold information. <span className="hero-gradient-text">Your business needs intelligence.</span>
            </h2>
            <p>
              Organisations handle thousands of documents, but extracting useful information remains
              time-consuming and fragmented.
            </p>
          </div>
          <ul className="hero-problem-list">
            {PROBLEMS.map((problem, i) => (
              <li key={problem} data-reveal style={{ '--i': i } as CSSProperties}>
                <span className="hero-problem-icon" aria-hidden>
                  <Icon>
                    <path d="M12 8v4.5" strokeLinecap="round" />
                    <circle cx="12" cy="15.8" r="0.6" fill="currentColor" stroke="none" />
                    <path d="M10.3 4.6 3.4 16.5A2 2 0 0 0 5.1 19.5h13.8a2 2 0 0 0 1.7-3L13.7 4.6a2 2 0 0 0-3.4 0Z" strokeLinejoin="round" />
                  </Icon>
                </span>
                {problem}
              </li>
            ))}
          </ul>
          <p className="hero-problem-answer" data-reveal>
            <span className="hero-gradient-text">SmartDoc</span> brings intelligence, structure and control to
            your document workflows.
          </p>
        </section>

        {/* Section 03 · What SmartDoc does */}
        <section id="platform" className="hero-section">
          <div className="hero-section-head" data-reveal>
            <p className="hero-kicker">What SmartDoc does</p>
            <h2>
              One platform. <span className="hero-gradient-text">Six intelligent capabilities.</span>
            </h2>
          </div>
          <div className="hero-cap-grid">
            {CAPABILITIES.map((cap, i) => (
              <article
                key={cap.title}
                className="hero-card hero-spot"
                data-reveal
                style={{ '--i': i } as CSSProperties}
                onMouseMove={trackSpotlight}
              >
                <span className="hero-card-icon">
                  <Icon>{cap.icon}</Icon>
                </span>
                <h3>{cap.title}</h3>
                <p>{cap.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Section 04 · How it works */}
        <section id="how-it-works" className="hero-section">
          <div className="hero-section-head" data-reveal>
            <p className="hero-kicker">How it works</p>
            <h2>
              From document to decision <span className="hero-gradient-text">in four steps.</span>
            </h2>
          </div>
          <ol className="hero-steps" data-reveal>
            {STEPS.map((step, i) => (
              <li key={step.title} style={{ '--i': i } as CSSProperties}>
                <span className="hero-step-icon">
                  <Icon>{step.icon}</Icon>
                  <span className="hero-step-num">{String(i + 1).padStart(2, '0')}</span>
                </span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Section 05 · Business applications */}
        <section id="industries" className="hero-section">
          <div className="hero-section-head" data-reveal>
            <p className="hero-kicker">Business applications</p>
            <h2>
              Built for <span className="hero-gradient-text">document-intensive industries.</span>
            </h2>
          </div>
          <div className="hero-ind-grid">
            {INDUSTRIES.map((ind, i) => (
              <article
                key={ind.title}
                className="hero-ind hero-spot"
                data-reveal
                style={{ '--i': i } as CSSProperties}
                onMouseMove={trackSpotlight}
              >
                <span className="hero-ind-icon">
                  <Icon>{ind.icon}</Icon>
                </span>
                <h3>{ind.title}</h3>
                <p>{ind.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Section 06 · Trust */}
        <section id="trust" className="hero-section hero-trust">
          <div className="hero-trust-copy" data-reveal>
            <p className="hero-kicker">Trust</p>
            <h2>
              Intelligence <span className="hero-gradient-text">with accountability.</span>
            </h2>
            <p>Document processing should not mean losing control. SmartDoc is designed around:</p>
          </div>
          <ul className="hero-trust-list">
            {TRUST_POINTS.map((point, i) => (
              <li key={point} data-reveal style={{ '--i': i } as CSSProperties}>
                <span className="hero-check" aria-hidden>
                  <Icon>
                    <path d="m6 12.5 4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
                  </Icon>
                </span>
                {point}
              </li>
            ))}
          </ul>
        </section>

        {/* Closing CTA */}
        <section className="hero-section">
          <div className="hero-final" data-reveal>
            <span className="hero-final-ring" aria-hidden />
            <h2>Your documents deserve to do more.</h2>
            <p>Bring intelligence, accuracy and visibility into your document workflows.</p>
            <p className="hero-final-small">Experience a smarter way to work with documents.</p>
            <Link to={ctaTo} className="hero-btn hero-btn--primary hero-btn--lg">
              {ctaLabel}
              <Icon>
                <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </Icon>
            </Link>
          </div>
        </section>
      </main>

      <footer className="hero-footer">
        <BrandLogo />
        <a
          href="http://ultriontech.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="hero-powered"
          aria-label="Powered by Ultrion Tech"
        >
          <span>Powered by</span>
          <img src={ultrionLogo} alt="Ultrion Tech" className="hero-ultrion-logo" />
        </a>
      </footer>
    </div>
  )
}
