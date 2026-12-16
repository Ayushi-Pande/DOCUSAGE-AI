import { ArrowDownRight, ArrowRight, ArrowUpRight, Bot, FileText, Files, MessageSquareText, Plus, Search, Sparkles, UploadCloud } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import useApp from '../hooks/useApp.js'
import ActivityChart from '../components/dashboard/ActivityChart.jsx'
import StatCard from '../components/dashboard/StatCard.jsx'
import DocumentStatus from '../components/common/DocumentStatus.jsx'

const questions = [
  ['What changed in the latest product requirements?', '2 sources · Demo example'],
  ['Summarize the vendor renewal terms', '4 sources · Demo example'],
  ['Which markets show the strongest growth?', '3 sources · Demo example'],
]
const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase()

function formatSize(bytes) { return `${(bytes / 1024 / 1024).toFixed(1)} MB` }

export default function Dashboard() {
  const { documents } = useApp()
  const navigate = useNavigate()
  const visibleDocs = documents.slice(0, 4)
  return <div className="dashboard-page">
    <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line" /> {today}</div><h2 className="welcome-title">Good morning, Jordan <span>✦</span></h2><p className="welcome-subtitle">Here’s what’s happening across your research workspace.</p></div><Link className="button button-primary" to="/documents"><Plus size={16} /> Add documents</Link></div>
    <div className="demo-notice"><Sparkles size={15} /><span><strong>DEMO WORKSPACE</strong> Metrics and sample documents below are illustrative and are not production activity.</span></div>
    <section className="stats-grid" aria-label="Sample workspace metrics"><StatCard icon={Files} label="Total documents" value="128" note="Demo workspace data" tone="green" /><StatCard icon={FileText} label="Pages processed" value="8,492" note="Demo workspace data" tone="green" /><StatCard icon={MessageSquareText} label="Questions answered" value="346" note="Demo workspace data" tone="green" /><StatCard icon={Bot} label="Processing status" value="Not connected" note="Demo mode · API unverified" tone="red" /></section>
    <section className="hero-ask"><div className="hero-ask-orbit orbit-one" /><div className="hero-ask-orbit orbit-two" /><div className="hero-ask-content"><span className="assistant-mark"><Sparkles size={17} /></span><div className="hero-ask-copy"><span className="hero-kicker">YOUR DOCUMENTS, IN CONTEXT</span><h2>Every answer starts with evidence.</h2><p>Ask a question across your documents and get source-linked answers.</p><button className="hero-ask-button" onClick={() => navigate('/assistant')}><span>Ask DOCUSAGE AI</span><ArrowRight size={16} /></button></div></div><div className="hero-ask-foot"><span><i className="live-dot" /> Citation-first research</span><span>DEMO MODE <span className="foot-divider">/</span> API not connected</span></div></section>
    <div className="dashboard-columns">
      <section className="panel activity-panel"><div className="panel-heading"><div><h3>Document activity</h3><p>Documents added this week <span className="demo-inline">· DEMO DATA</span></p></div><span className="period-select">Last 7 days <ArrowDownRight size={13} /></span></div><div className="activity-legend"><span className="legend-key"><i /> Documents added</span><span className="legend-key failed-legend"><i /> Failed processing</span><span className="activity-sample">Sample activity</span></div><ActivityChart /></section>
      <section className="panel quick-panel"><div className="panel-heading"><div><h3>Quick actions</h3><p>Pick up where you left off</p></div></div><div className="quick-actions"><button onClick={() => navigate('/documents')}><span className="quick-icon quick-violet"><UploadCloud size={17} /></span><span><strong>Upload documents</strong><small>Add PDFs to your library</small></span><ArrowRight size={15} /></button><button onClick={() => navigate('/search')}><span className="quick-icon quick-blue"><Search size={17} /></span><span><strong>Search your library</strong><small>Find evidence across files</small></span><ArrowRight size={15} /></button><button onClick={() => navigate('/compare')}><span className="quick-icon quick-green"><Files size={17} /></span><span><strong>Compare documents</strong><small>Spot changes and conflicts</small></span><ArrowRight size={15} /></button></div></section>
    </div>
    <div className="dashboard-columns bottom-columns">
      <section className="panel recent-panel"><div className="panel-heading"><div><h3>Recent documents</h3><p>Your latest additions <span className="demo-inline">· Sample rows are marked</span></p></div><Link className="text-link" to="/documents">View all <ArrowRight size={14} /></Link></div><div className="table-scroll"><table className="data-table"><thead><tr><th>DOCUMENT</th><th>STATUS</th><th>ADDED</th></tr></thead><tbody>{visibleDocs.map((doc) => <tr key={doc.id}><td><span className="file-cell"><span className="file-icon"><FileText size={16} /></span><span><strong>{doc.name}</strong><small>{formatSize(doc.size)}{doc.demo ? ' · Sample' : ''}</small></span></span></td><td><DocumentStatus status={doc.status} /></td><td>{doc.date}</td></tr>)}</tbody></table></div>{visibleDocs.length === 0 && <p className="subtle-empty">No documents added yet.</p>}</section>
      <section className="panel questions-panel"><div className="panel-heading"><div><h3>Recent questions</h3><p>Conversation starters <span className="demo-inline">· DEMO EXAMPLES</span></p></div><Link className="icon-button panel-more" to="/assistant" aria-label="Open assistant"><ArrowRight size={16} /></Link></div><div className="question-list">{questions.map(([question, detail]) => <button key={question} onClick={() => navigate('/assistant', { state: { question } })}><span className="question-spark"><Sparkles size={14} /></span><span><strong>{question}</strong><small>{detail}</small></span><ArrowUpRight size={14} /></button>)}</div></section>
    </div>
  </div>
}