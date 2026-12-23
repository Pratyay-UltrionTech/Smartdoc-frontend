import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  deleteCompany,
  listCompanies,
  updateCompanyStatus,
  type Company,
} from '../api/companies'
import CompanyForm from '../components/company/CompanyForm'
import CompanyList from '../components/company/CompanyList'
import { useConfirm } from '../components/ConfirmDialog'

export default function AddCompanyPage() {
  const navigate = useNavigate()
  const confirm = useConfirm()
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyCompanyId, setBusyCompanyId] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingCompany, setEditingCompany] = useState<Company | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setCompanies(await listCompanies())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load companies.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (!modalOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setModalOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modalOpen])

  async function onToggleStatus(company: Company) {
    const nextStatus = company.status === 'active' ? 'stopped' : 'active'
    const ok = await confirm(
      nextStatus === 'stopped'
        ? {
            title: 'Stop company?',
            message: (
              <>
                All users in <strong>{company.name}</strong> will be blocked from logging in and
                using SmartDoc.
              </>
            ),
            confirmLabel: 'Stop Company',
            tone: 'warning',
          }
        : {
            title: 'Reactivate company?',
            message: (
              <>
                Users in <strong>{company.name}</strong> will be able to log in again.
              </>
            ),
            confirmLabel: 'Reactivate',
            tone: 'default',
          },
    )
    if (!ok) return

    setBusyCompanyId(company.id)
    setError('')
    try {
      await updateCompanyStatus(company.id, nextStatus)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update company status.')
    } finally {
      setBusyCompanyId(null)
    }
  }

  async function onDeleteCompany(company: Company) {
    if (
      !(await confirm({
        title: 'Delete company?',
        message: (
          <>
            <strong>{company.name}</strong> and all users belonging to it will be permanently
            deleted.
          </>
        ),
        confirmLabel: 'Delete Company',
      }))
    ) {
      return
    }
    setBusyCompanyId(company.id)
    setError('')
    try {
      await deleteCompany(company.id)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete company.')
    } finally {
      setBusyCompanyId(null)
    }
  }

  return (
    <div className="members-page">
      <CompanyList
        companies={companies}
        loading={loading}
        error={error}
        busyCompanyId={busyCompanyId}
        onRetry={() => void refresh()}
        onAddClick={() => {
          setEditingCompany(null)
          setModalOpen(true)
        }}
        onEditClick={(company) => {
          setEditingCompany(company)
          setModalOpen(true)
        }}
        onUsersClick={(company) => navigate(`/admin/companies/${company.id}/users`)}
        onUsageClick={(company) => navigate(`/admin/companies/${company.id}/usage`)}
        onToggleStatus={(company) => void onToggleStatus(company)}
        onDelete={(company) => void onDeleteCompany(company)}
      />

      {modalOpen ? (
        <div
          className="cmp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Add Company"
          onClick={(event) => {
            if (event.target === event.currentTarget) setModalOpen(false)
          }}
        >
          <div className="cmp-modal">
            <CompanyForm
              key={editingCompany?.id || 'new'}
              company={editingCompany}
              onCreated={() => {
                setModalOpen(false)
                setEditingCompany(null)
                void refresh()
              }}
              onClose={() => {
                setModalOpen(false)
                setEditingCompany(null)
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}
