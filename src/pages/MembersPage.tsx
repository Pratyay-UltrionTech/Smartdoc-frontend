import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { createMember, deleteMember, listMembers, type AuthUser } from '../api/auth'
import { useConfirm } from '../components/ConfirmDialog'

export default function MembersPage() {
  const confirm = useConfirm()
  const [members, setMembers] = useState<AuthUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      setMembers(await listMembers())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load members.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  async function onCreate(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      await createMember({ email: email.trim(), password, name: name.trim() })
      setName('')
      setEmail('')
      setPassword('')
      setMessage('Member account created.')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create member.')
    } finally {
      setSaving(false)
    }
  }

  async function onDelete(id: string) {
    const ok = await confirm({
      title: 'Delete member?',
      message: 'This member account will be removed and their login will stop working.',
      confirmLabel: 'Delete Member',
    })
    if (!ok) return
    setError('')
    setMessage('')
    try {
      await deleteMember(id)
      setMessage('Member deleted.')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete member.')
    }
  }

  return (
    <div className="members-page">
      <header className="members-hero">
        <div>
          <p className="udi-eyebrow">Administration</p>
          <h1>Add Member</h1>
          <p>
            Create accounts for teammates. Members can use SmartDoc with only their own documents and
            analytics — not the global admin view.
          </p>
        </div>
      </header>

      <div className="members-grid">
        <section className="members-card">
          <h2>Create account</h2>
          <form className="members-form" onSubmit={(event) => void onCreate(event)}>
            <label>
              Name
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Jane Doe" />
            </label>
            <label>
              Email
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="member@company.com"
              />
            </label>
            <label>
              Temporary password
              <input
                type="text"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters"
              />
            </label>
            {error ? <p className="login-error">{error}</p> : null}
            {message ? <p className="members-success">{message}</p> : null}
            <button type="submit" className="udi-btn udi-btn-primary" disabled={saving}>
              {saving ? 'Creating…' : 'Create member'}
            </button>
          </form>
        </section>

        <section className="members-card">
          <div className="members-list-head">
            <h2>Members</h2>
            <button type="button" className="udi-btn udi-btn-ghost" onClick={() => void refresh()}>
              Refresh
            </button>
          </div>
          {loading ? <p className="uan-muted">Loading members…</p> : null}
          {!loading && !members.length ? (
            <p className="uan-muted">No members yet. Create the first account on the left.</p>
          ) : null}
          <ul className="members-list">
            {members.map((member) => (
              <li key={member.id}>
                <div>
                  <strong>{member.name || member.email}</strong>
                  <span>{member.email}</span>
                </div>
                <button
                  type="button"
                  className="udi-btn udi-btn-ghost"
                  onClick={() => void onDelete(member.id)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
