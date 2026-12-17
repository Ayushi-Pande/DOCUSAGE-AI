import { ArrowUpRight, FileText, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import './Auth.css'

export function AuthFrame({ eyebrow, title, description, children, footer }) {
  return (
    <main className="auth-page">
      <section className="auth-aside" aria-label="DOCUSAGE AI">
        <Link className="auth-brand" to="/login" aria-label="DOCUSAGE AI home">
          <span className="auth-brand-mark"><FileText size={20} /></span>
          <span>DOCUSAGE <b>AI</b></span>
        </Link>
        <div className="auth-aside-copy">
          <span className="auth-aside-kicker"><i /> YOUR DOCUMENTS, IN CONTEXT</span>
          <h2>Clarity begins<br />with what you know.</h2>
          <p>Bring your documents together and make every answer traceable to its source.</p>
        </div>
        <div className="auth-document-art" aria-hidden="true">
          <div className="auth-art-sheet auth-art-sheet-back"><i /><i /><i /><b /></div>
          <div className="auth-art-sheet auth-art-sheet-front"><span><FileText size={20} /></span><strong>FIELD NOTES</strong><i /><i /><b /></div>
          <div className="auth-art-seal"><ShieldCheck size={19} /></div>
        </div>
        <div className="auth-aside-foot"><span>PRIVATE BY DESIGN</span><span>01 <i /> 03</span></div>
      </section>
      <section className="auth-main">
        <div className="auth-mobile-brand"><span className="auth-brand-mark"><FileText size={19} /></span><span>DOCUSAGE <b>AI</b></span></div>
        <div className="auth-panel">
          <div className="auth-heading">
            <span className="auth-eyebrow">{eyebrow}</span>
            <h1>{title}</h1>
            {description && <p>{description}</p>}
          </div>
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
        </div>
        <div className="auth-legal"><span>DOCUSAGE AI</span><span>Thoughtful work. Grounded answers.</span><ArrowUpRight size={13} aria-hidden="true" /></div>
      </section>
    </main>
  )
}

export function AuthNotice({ children, tone = 'error' }) {
  if (!children) return null
  return <div className={`auth-notice auth-notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>{children}</div>
}

export function AuthAvailability() {
  if ((import.meta.env.VITE_API_URL || '').trim()) return null
  return <div className="auth-not-configured" role="status">Authentication provider not configured. Forms are ready, but require a connected API.</div>
}