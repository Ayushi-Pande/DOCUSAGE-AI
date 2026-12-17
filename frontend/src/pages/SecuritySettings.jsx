import { KeyRound } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function SecuritySettings() {
  return (
    <div className="feature-page">
      <div className="section-intro"><div><div className="eyebrow">ACCOUNT</div><h2>Security</h2><p>Authentication settings managed by your account provider.</p></div></div>
      <section className="panel" style={{ maxWidth: 680, padding: 22 }}>
        <div className="panel-heading"><div className="panel-title-wrap"><span className="panel-icon panel-icon-rose"><KeyRound size={16} /></span><div><h3>Password</h3><p>Password changes require a connected authentication provider.</p></div></div></div>
        <Link className="button button-secondary" style={{ marginTop: 18, textDecoration: 'none' }} to="/forgot-password">Request password reset</Link>
      </section>
    </div>
  )
}