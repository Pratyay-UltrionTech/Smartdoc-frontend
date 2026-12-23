import type { CSSProperties, FormEvent, KeyboardEvent, PointerEvent } from 'react'
import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import ultrionLogo from '../assets/ultrion-tech.png'
import BrandMark, { BrandWord } from '../components/BrandMark'
import './LoginPage.css'

const NETWORK_ERROR_MESSAGES = ['Failed to fetch', 'NetworkError when attempting to fetch resource.', 'Load failed']

/** Background document tiles: horizontal position, size, drift duration and start offset. */
const FLOATING_DOCS = [
  { x: 6, size: 54, dur: 26, delay: -4 },
  { x: 17, size: 38, dur: 32, delay: -18 },
  { x: 29, size: 46, dur: 28, delay: -10 },
  { x: 70, size: 42, dur: 30, delay: -22 },
  { x: 82, size: 58, dur: 24, delay: -7 },
  { x: 93, size: 36, dur: 34, delay: -15 },
]

type LoginErrorCopy = { title: string; hint: string }

/** Rewords raw login errors without changing which errors can occur. */
function describeLoginError(message: string): LoginErrorCopy {
  if (message === 'Invalid email or password.') {
    return {
      title: "That email and password didn't match.",
      hint: 'Check both for typos and make sure Caps Lock is off, then try again.',
    }
  }
  if (/company account has been stopped/i.test(message)) {
    return {
      title: "Your company's SmartDoc access is paused.",
      hint: 'Contact your SmartDoc administrator to restore access.',
    }
  }
  if (NETWORK_ERROR_MESSAGES.includes(message)) {
    return {
      title: "We couldn't reach SmartDoc.",
      hint: 'Check your internet or VPN connection, then try again.',
    }
  }
  return {
    title: "Sign-in didn't go through.",
    hint: 'Try again in a moment. If it keeps happening, contact your SmartDoc administrator.',
  }
}

function BrandLogo() {
  return (
    <div className="login-logo">
      <BrandMark className="login-logo-mark" size={36} />
      <BrandWord className="login-logo-word" />
    </div>
  )
}

function LoginBackdrop() {
  return (
    <div className="login-backdrop" aria-hidden>
      <span className="login-glow login-glow--a" />
      <span className="login-glow login-glow--b" />
      <span className="login-glow login-glow--c" />
      <span className="login-grid" />
      <span className="login-spotlight" />
      {FLOATING_DOCS.map((doc, i) => (
        <span
          key={i}
          className="login-float-doc"
          style={
            {
              '--x': `${doc.x}%`,
              '--size': `${doc.size}px`,
              '--dur': `${doc.dur}s`,
              '--delay': `${doc.delay}s`,
            } as CSSProperties
          }
        >
          <span />
          <span />
          <span />
        </span>
      ))}
    </div>
  )
}

/** Feeds the pointer position to the background spotlight. */
function trackPointer(event: PointerEvent<HTMLDivElement>) {
  const el = event.currentTarget
  el.style.setProperty('--px', `${event.clientX}px`)
  el.style.setProperty('--py', `${event.clientY}px`)
}

export default function LoginPage() {
  const { user, loading, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [capsLockOn, setCapsLockOn] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const from = (location.state as { from?: string } | null)?.from || '/'

  if (loading) {
    return (
      <div className="auth-loading">
        <div className="auth-spinner" aria-hidden />
        <p>Loading workspace…</p>
      </div>
    )
  }

  if (user) {
    return <Navigate to={from} replace />
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(email.trim(), password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.')
    } finally {
      setSubmitting(false)
    }
  }

  function syncCapsLock(event: KeyboardEvent<HTMLInputElement>) {
    setCapsLockOn(event.getModifierState('CapsLock'))
  }

  const errorCopy = error ? describeLoginError(error) : null
  const passwordDescribedBy = [capsLockOn ? 'login-caps' : '', errorCopy ? 'login-error' : '']
    .filter(Boolean)
    .join(' ')

  return (
    <div className="login-page" onPointerMove={trackPointer}>
      <LoginBackdrop />

      <header className="login-topbar">
        <Link to="/welcome" className="login-home-link" aria-label="SmartDoc home">
          <BrandLogo />
        </Link>
        <a
          href="http://ultriontech.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="login-maker"
          aria-label="Ultrion Tech"
        >
          <img src={ultrionLogo} alt="Ultrion Tech" className="login-maker-logo" />
        </a>
      </header>

      <main className="login-panel">
        <div className="login-card-wrap">
          <span className="login-card-ring" aria-hidden />
          <div className="login-card">
            <div className="login-heading">
              <BrandMark className="login-heading-mark" size={56} />
              <h1>Sign in to SmartDoc</h1>
              <p>Welcome back. Use your work account.</p>
            </div>

            <form className="login-form" onSubmit={(event) => void onSubmit(event)} aria-busy={submitting}>
              <div className="login-field">
                <label htmlFor="login-email">Work email</label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  inputMode="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  placeholder="you@company.com"
                  aria-invalid={errorCopy ? true : undefined}
                  aria-describedby={errorCopy ? 'login-error' : undefined}
                />
              </div>

              <div className="login-field">
                <label htmlFor="login-password">Password</label>
                <div className="login-password-wrap">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    onKeyDown={syncCapsLock}
                    onKeyUp={syncCapsLock}
                    onBlur={() => setCapsLockOn(false)}
                    required
                    placeholder="Enter your password"
                    aria-invalid={errorCopy ? true : undefined}
                    aria-describedby={passwordDescribedBy || undefined}
                  />
                  <button
                    type="button"
                    className="login-password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-controls="login-password"
                    aria-label="Show password"
                    aria-pressed={showPassword}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      {showPassword ? (
                        <>
                          <path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6C3.7 8.5 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
                          <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />
                        </>
                      ) : (
                        <>
                          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                          <circle cx="12" cy="12" r="3" />
                        </>
                      )}
                    </svg>
                  </button>
                </div>
                <p id="login-caps" className="login-caps" aria-live="polite">
                  {capsLockOn ? (
                    <>
                      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                        <path d="M10 3.5 3.5 10H7v3.5h6V10h3.5L10 3.5Z" strokeLinejoin="round" />
                        <path d="M7 16.5h6" strokeLinecap="round" />
                      </svg>
                      Caps Lock is on.
                    </>
                  ) : null}
                </p>
              </div>

              <div className="login-alert-slot" role="alert">
                {errorCopy ? (
                  <div id="login-error" className="login-alert">
                    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                      <circle cx="10" cy="10" r="7.25" />
                      <path d="M10 6.25v4.5" strokeLinecap="round" />
                      <circle cx="10" cy="13.6" r="0.6" fill="currentColor" stroke="none" />
                    </svg>
                    <p>
                      <strong>{errorCopy.title}</strong> {errorCopy.hint}
                    </p>
                  </div>
                ) : null}
              </div>

              <button type="submit" className="login-submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <span className="login-submit-spinner" aria-hidden />
                    Signing in…
                  </>
                ) : (
                  'Sign in'
                )}
              </button>
            </form>

            <p className="login-help">No account? Ask your SmartDoc administrator.</p>
          </div>
        </div>

        <Link to="/welcome" className="login-back">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <path d="M19 12H5M11 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back to home
        </Link>
      </main>
    </div>
  )
}
