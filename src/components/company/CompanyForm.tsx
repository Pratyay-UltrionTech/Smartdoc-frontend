import type { FormEvent } from 'react'
import { useId, useState } from 'react'
import { createCompany, updateCompany, type Company } from '../../api/companies'
import LogoUpload, { LOGO_ACCEPT, LOGO_MAX_BYTES } from './LogoUpload'

type CompanyFormProps = {
  company?: Company | null
  onCreated: (company: Company) => void
  onClose?: () => void
}

function validateLogo(file: File | null): string {
  if (!file) return ''
  if (!LOGO_ACCEPT.split(',').includes(file.type)) {
    return 'Unsupported format. Use PNG, JPG, WEBP, GIF or SVG.'
  }
  if (file.size > LOGO_MAX_BYTES) return 'Logo must be 2MB or smaller.'
  return ''
}

export default function CompanyForm({ company, onCreated, onClose }: CompanyFormProps) {
  const isEdit = Boolean(company)
  const nameId = useId()
  const nameErrorId = `${nameId}-error`
  const [name, setName] = useState(company?.name || '')
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [existingLogo, setExistingLogo] = useState<string | null>(company?.logo_data_url || null)
  const [removeLogo, setRemoveLogo] = useState(false)
  const [nameTouched, setNameTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const nameError = name.trim() ? '' : 'Company name is required'
  const logoError = validateLogo(logoFile)
  const showNameError = nameTouched && Boolean(nameError)
  const isInvalid = Boolean(nameError || logoError)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setNameTouched(true)
    if (isInvalid || saving) return
    setSaving(true)
    setSubmitError('')
    try {
      const saved =
        isEdit && company
          ? await updateCompany(company.id, {
              name: name.trim(),
              logo: logoFile,
              removeLogo,
            })
          : await createCompany({ name: name.trim(), logo: logoFile })
      setName('')
      setLogoFile(null)
      setNameTouched(false)
      onCreated(saved)
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : isEdit
            ? 'Unable to update company.'
            : 'Unable to add company.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="members-card cmp-card" aria-labelledby={`${nameId}-title`}>
      <div className="cmp-card-head cmp-card-head-row">
        <h2 id={`${nameId}-title`}>{isEdit ? 'Edit Company' : 'Company Details'}</h2>
        {onClose ? (
          <button
            type="button"
            className="cmp-icon-btn"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        ) : null}
      </div>

      {submitError ? (
        <div className="cmp-alert error" role="alert">
          <span className="cmp-alert-icon" aria-hidden>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7.5v5.5M12 16.5h.01" strokeLinecap="round" />
            </svg>
          </span>
          <div className="cmp-alert-body">
            <span>{submitError}</span>
          </div>
          <button
            type="button"
            className="cmp-icon-btn cmp-alert-close"
            onClick={() => setSubmitError('')}
            aria-label="Dismiss message"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ) : null}

      <form className="cmp-form" onSubmit={(event) => void onSubmit(event)} noValidate>
        <div className="cmp-field">
          <label className="cmp-label" htmlFor={nameId}>
            Company Name <span className="cmp-required" aria-hidden>*</span>
          </label>
          <input
            id={nameId}
            className={`cmp-input${showNameError ? ' has-error' : ''}`}
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => setNameTouched(true)}
            placeholder="e.g. Acme Corp"
            autoComplete="organization"
            maxLength={120}
            required
            disabled={saving}
            aria-invalid={showNameError}
            aria-describedby={showNameError ? nameErrorId : undefined}
          />
          {showNameError ? (
            <p className="cmp-field-error" id={nameErrorId} role="alert">
              {nameError}
            </p>
          ) : null}
        </div>

        <LogoUpload
          file={logoFile}
          existingUrl={existingLogo}
          onChange={(file) => {
            setLogoFile(file)
            if (file) setRemoveLogo(false)
          }}
          onRemoveExisting={() => {
            setExistingLogo(null)
            setRemoveLogo(true)
          }}
          error={logoError}
          disabled={saving}
        />

        <button
          type="submit"
          className="udi-btn udi-btn-primary cmp-submit"
          disabled={isInvalid || saving}
          aria-busy={saving}
        >
          {saving ? (
            <>
              <span className="cmp-spinner" aria-hidden />
              {isEdit ? 'Saving...' : 'Adding...'}
            </>
          ) : isEdit ? (
            'Save Changes'
          ) : (
            'Add Company'
          )}
        </button>
      </form>
    </section>
  )
}
