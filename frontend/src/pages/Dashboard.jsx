import { useState } from 'react'
import { Activity, ArrowRight, ArrowUpRight, CalendarDays, FileSearch, FileText, Files, GitCompareArrows, LockKeyhole, MessageSquareText, Search, Sparkles, UploadCloud } from 'lucide-react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import useApp from '../hooks/useApp.js'
import useWorkspace from '../hooks/useWorkspace.js'
import ActivityChart from '../components/dashboard/ActivityChart.jsx'
import StatCard from '../components/dashboard/StatCard.jsx'
import DocumentStatus from '../components/common/DocumentStatus.jsx'

const questions = [
  'What changed in the latest product requirements?',
  'Summarize the vendor renewal terms',
  'Which markets show the strongest growth?',
]
const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase()

function formatSize(bytes) { return `${(bytes / 1024 / 1024).toFixed(1)} MB` }

export default function Dashboard() {
  const { documents } = useApp()
  const { workspace } = useWorkspace()
  const { notify } = useOutletContext()
  const navigate = useNavigate()
  const reduceMotion = useReducedMotion()
  const floatTransition = reduceMotion ? { duration: 0 } : { duration: 4.8, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }
  const [question, setQuestion] = useState('')
  const firstName = (workspace?.full_name || 'there').trim().split(/\s+/)[0]
  const visibleDocs = documents.slice(0, 4)
  const connectedDocs = documents.filter((doc) => !doc.demo)
  const processedDocs = connectedDocs.filter((doc) => /ready|complete|processed|success/i.test(doc.status || '')).length
  const processedValue = connectedDocs.length ? processedDocs.toLocaleString() : '5'
  const documentActions = [
    { label: 'Upload PDF', icon: UploadCloud, to: '/documents', message: 'Opening the document library' },
    { label: 'Generate Summary', icon: FileText, to: '/summaries', message: 'Opening Summaries' },
    { label: 'Compare Files', icon: GitCompareArrows, to: '/compare', message: 'Opening document comparison' },
    { label: 'Smart Search', icon: Search, to: '/search', message: 'Opening Smart Search' },
  ]

  function submitQuestion(event) {
    event.preventDefault()
    if (!question.trim()) return
    notify('Question ready in the AI Assistant')
    navigate('/assistant', { state: { question: question.trim() } })
  }

  return <motion.div className="dashboard-page" initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={reduceMotion ? { duration: 0 } : { duration: .32 }}>
    <section className="welcome-hero">
      <div className="welcome-copy">
        <div className="eyebrow"><span className="eyebrow-line" /> {today}</div>
        <h2>Welcome back, {firstName}! <Sparkles className="welcome-sparkle" size={23} /></h2>
        <p>Your document intelligence workspace, ready for your next question.</p>
        <span className="welcome-script">Explore · Analyze · Discover</span>
        <Link className="button button-primary hero-cta" to="/documents" onClick={() => notify('Opening the document library')}> <UploadCloud size={16} /> Upload Documents <ArrowRight size={16} /></Link>
      </div>
      <div className="welcome-art" aria-hidden="true">
        <div className="welcome-art-glow" />
        <motion.div className="art-document art-document-rear" animate={reduceMotion ? { y: 0, rotate: 6 } : { y: [0, -6, 0], rotate: [6, 4, 6] }} transition={floatTransition}>
          <span className="art-file-mark"><FileSearch size={19} /></span><i /><i /><i className="short" /><b />
        </motion.div>
        <motion.div className="art-document art-document-front" animate={reduceMotion ? { y: 0, rotate: -4 } : { y: [0, 6, 0], rotate: [-4, -2, -4] }} transition={{ ...floatTransition, delay: reduceMotion ? 0 : .3 }}>
          <span className="art-file-mark"><FileText size={21} /></span><i /><i /><i className="short" /><b />
        </motion.div>
        <div className="art-folder"><span className="folder-tab" /><div className="folder-face"><span className="folder-emblem"><Files size={24} /></span><span className="folder-label">DOCUSAGE<br />LIBRARY</span></div></div>
        <div className="art-orbit orbit-a" /><div className="art-orbit orbit-b" />
        <div className="hero-checklist"><span><i /> Hybrid search</span><span><i /> Source citations</span><span><i /> Document comparison</span><small>AVAILABLE WHEN CONNECTED</small></div>
      </div>
    </section>
    <div className="dashboard-demo-note"><Sparkles size={14} /><span><strong>DEMO DATA</strong> Usage figures and chart are illustrative; connected document counts are live when available.</span></div>
    <section className="stats-grid dashboard-kpis" aria-label="Workspace metrics">
      <StatCard index={0} icon={Files} label="Documents Processed" value={processedValue} note={connectedDocs.length ? 'CONNECTED DATA' : 'DEMO DATA'} tone="rose" />
      <StatCard index={1} icon={MessageSquareText} label="Queries Answered" value="1.8k" note="DEMO DATA" tone="sage" />
      <StatCard index={2} icon={Activity} label="Average Response Time" value="~1.2s" note="DEMO DATA" tone="lavender" />
      <StatCard index={3} icon={LockKeyhole} label="Accurate Answers" value="100%" note="DEMO DATA · NOT VERIFIED" tone="gold" />
    </section>
    <div className="dashboard-body">
      <div className="dashboard-main-column">
        <div className="dashboard-top-grid">
          <section className="panel activity-panel"><div className="panel-heading"><div className="panel-title-wrap"><span className="panel-icon panel-icon-rose"><Activity size={17} /></span><div><h3>Document Analytics</h3><p>Sample workspace activity · DEMO DATA</p></div></div><span className="period-select"><CalendarDays size={13} /> Last 7 days</span></div><div className="activity-legend"><span className="legend-key"><i /> Pages processed</span><span className="legend-key failed-legend"><i /> Failed processing</span></div><ActivityChart /></section>
          <section className="panel insights-panel"><div className="panel-heading"><div className="panel-title-wrap"><span className="panel-icon panel-icon-lavender"><Sparkles size={17} /></span><div><h3>Key Insights</h3><p>Demo prompts to explore your library</p></div></div><span className="demo-chip">DEMO</span></div><div className="insight-list">{questions.map((item, index) => { const InsightIcon = [CalendarDays, FileSearch, GitCompareArrows][index]; return <button className="insight-item" key={item} onClick={() => { notify('Question ready in the AI Assistant'); navigate('/assistant', { state: { question: item } }) }}><span className={`insight-icon insight-icon-${index}`}><InsightIcon size={16} /></span><span className="insight-copy"><strong>{item}</strong><small>Demo prompt · Ask DOCUSAGE AI</small></span><ArrowUpRight size={15} /></button>})}</div></section>
        </div>
        <div className="dashboard-bottom-grid">
          <section className="panel dashboard-documents-panel"><div className="panel-heading"><div className="panel-title-wrap"><span className="panel-icon panel-icon-rose"><Files size={17} /></span><div><h3>Your Documents</h3><p>Recent files · sample rows labeled</p></div></div><Link className="text-link" to="/documents" onClick={() => notify('Opening the document library')}>View all <ArrowRight size={14} /></Link></div>{visibleDocs.length ? <div className="dashboard-document-list">{visibleDocs.map((doc, index) => <motion.article className="dashboard-document-card" key={doc.id} initial={reduceMotion ? false : { opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} whileHover={reduceMotion ? undefined : { y: -2 }} transition={reduceMotion ? { duration: 0 } : { delay: index * .055, duration: .22 }}><span className="dashboard-pdf-icon"><FileText size={19} /><small>PDF</small></span><div className="dashboard-document-copy"><strong>{doc.name}</strong><span>{doc.pages ? `${doc.pages} pages` : 'Page count unavailable'} · {formatSize(doc.size)}</span><DocumentStatus status={doc.status} />{doc.demo && <small className="sample-tag">DEMO SAMPLE</small>}</div><button className="mini-view-button" onClick={() => navigate('/documents')} aria-label={`View ${doc.name} in document library`}>View <ArrowRight size={12} /></button></motion.article>)}</div> : <div className="dashboard-empty"><FileText size={19} /><span>No connected documents to show.</span><Link to="/documents">Open library <ArrowRight size={13} /></Link></div>}</section>
          <section className="panel recent-activity-panel"><div className="panel-heading"><div className="panel-title-wrap"><span className="panel-icon panel-icon-lavender"><Sparkles size={17} /></span><div><h3>Quick Actions</h3><p>Go straight to a workspace tool</p></div></div></div><div className="quick-actions-grid">{documentActions.map(({ label, icon: Icon, to, message }) => <button className="quick-action-card" key={label} onClick={() => { notify(message); navigate(to) }}><span><Icon size={19} /></span><strong>{label}</strong><ArrowRight size={14} /></button>)}</div><div className="recent-activity-heading"><span className="activity-file-icon"><Activity size={14} /></span><strong>Recent Activity</strong><Link className="text-link" to="/documents">View all <ArrowRight size={13} /></Link></div>{visibleDocs.length ? <div className="recent-activity-list">{visibleDocs.slice(0, 3).map((doc) => <div className="recent-activity-item" key={doc.id}><span className="activity-file-icon"><FileText size={14} /></span><span className="recent-activity-copy"><strong>{doc.name}</strong><small>{doc.demo ? `Sample record · ${doc.date}` : `Added · ${doc.date}`}</small></span><DocumentStatus status={doc.status} /></div>)}</div> : <div className="dashboard-empty"><Activity size={19} /><span>Activity appears when documents are connected.</span></div>}</section>
        </div>
      </div>
      <aside className="panel assistant-panel"><div className="assistant-panel-heading"><span className="bot-portrait" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="M32 9v7" stroke="#8e6e2e" strokeWidth="3" strokeLinecap="round" /><circle cx="32" cy="7" r="3" fill="#d6b46a" /><rect x="12" y="18" width="40" height="32" rx="12" fill="#fff4d2" stroke="#123d2b" strokeWidth="2.5" /><path d="M12 29H8a3 3 0 0 0 0 6h4m40-6h4a3 3 0 0 1 0 6h-4" fill="#f2dfae" stroke="#123d2b" strokeWidth="2" /><circle cx="24" cy="32" r="3" fill="#123d2b" /><circle cx="40" cy="32" r="3" fill="#123d2b" /><path d="M25 41q7 6 14 0" fill="none" stroke="#9b782f" strokeWidth="2.5" strokeLinecap="round" /><path d="M25 50v5m14-5v5M21 57h22" stroke="#123d2b" strokeWidth="2.5" strokeLinecap="round" /></svg></span><div><h3>Talk to DOCUSAGE AI <Sparkles size={13} /></h3><p>Ask anything about your documents</p></div><span className="assistant-status" title="API connection not verified" /></div><div className="assistant-greeting"><span>DEMO MODE</span><p>Ready to help once your document API is connected.</p></div><div className="assistant-prompts">{['Summarize these documents', 'What is the key finding?', 'Compare two reports'].map((prompt) => <button key={prompt} onClick={() => { notify('Question ready in the AI Assistant'); navigate('/assistant', { state: { question: prompt } }) }}><ArrowRight size={13} />{prompt}<ArrowRight size={13} /></button>)}</div><form className="assistant-quick-form" onSubmit={submitQuestion}><input aria-label="Ask DOCUSAGE AI" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Type your question..." /><button type="submit" disabled={!question.trim()} aria-label="Send question"><ArrowRight size={16} /></button></form><div className="assistant-panel-note">Answers and citations appear only when returned by the API.</div><section className="privacy-panel"><span className="privacy-icon"><LockKeyhole size={17} /></span><div><strong>Secure &amp; Private</strong><p>API connection is unverified. Privacy depends on the connected service.</p></div><Link to="/settings" aria-label="Review API connection settings"><ArrowRight size={15} /></Link></section></aside>
    </div>
  </motion.div>
}