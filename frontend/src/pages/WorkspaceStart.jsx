import { useState } from 'react'
import { BookOpenText, LoaderCircle } from 'lucide-react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import useWorkspace from '../hooks/useWorkspace.js'
import { getApiError } from '../services/api.js'
import './WorkspaceStart.css'

export default function WorkspaceStart() {
  const { status, error, startWorkspace } = useWorkspace()
  const location = useLocation()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [mobileNumber, setMobileNumber] = useState('')
  const [requestError, setRequestError] = useState('')
  const [busy, setBusy] = useState(false)

  if (status === 'checking') return <main className="workspace-start-loading" role="status">Loading workspace…</main>
  if (status === 'ready') return <Navigate to="/" replace />

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setRequestError('')
    try {
      await startWorkspace(fullName, mobileNumber)
      navigate(location.state?.from?.pathname || '/', { replace: true })
    } catch (requestError) {
      setRequestError(getApiError(requestError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="workspace-start">
      <section className="workspace-start-form-wrap" aria-label="Continue to DOCUSAGE AI">
        <div className="workspace-start-brand" aria-label="DOCUSAGE AI">
          <span><BookOpenText size={20} /></span>
          <strong>DOCUSAGE <i>AI</i></strong>
        </div>
        <h1>Welcome to DOCUSAGE AI</h1>
        <form className="workspace-start-form" onSubmit={submit}>
          <label htmlFor="workspace-full-name">Full Name
            <input id="workspace-full-name" autoComplete="name" maxLength={100} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" required value={fullName} />
          </label>
          <label htmlFor="workspace-mobile-number">Mobile Number
            <input id="workspace-mobile-number" autoComplete="tel" inputMode="tel" maxLength={20} minLength={6} onChange={(event) => setMobileNumber(event.target.value)} placeholder="+1 555 123 4567" required type="tel" value={mobileNumber} />
          </label>
          {(requestError || error) && <p className="workspace-start-error" role="alert">{requestError || error}</p>}
          <button className="workspace-start-submit" disabled={busy || status === 'creating'} type="submit">
            {busy || status === 'creating' ? <><LoaderCircle className="workspace-start-spinner" size={17} />Starting…</> : 'Continue'}
          </button>
        </form>
      </section>
    </main>
  )
}
