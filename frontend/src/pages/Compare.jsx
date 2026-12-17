import { useState } from 'react'
import { AlertCircle, ArrowLeftRight, Check, FileText, GitCompareArrows, Plus, Scale } from 'lucide-react'
import useApp from '../hooks/useApp.js'
import { compareDocuments } from '../services/searchService.js'
import { getApiError } from '../services/api.js'

const textOf = (item) => typeof item === 'string' ? item : item.text || item.claim || item.description || item.reason || ''
function Evidence({ sources = [] }) { return sources.length ? <div className="compare-sources">{sources.map((source, index) => <span key={index}><FileText size={11} />{source.document_name || source.document || 'Source'}{source.page || source.page_number ? ` · p. ${source.page || source.page_number}` : ''}{source.text ? ` — ${source.text}` : ''}</span>)}</div> : <span className="no-evidence">No page-level evidence returned</span> }

export default function Compare() {
  const { documents } = useApp()
  const candidates = documents.filter((doc) => !doc.demo && doc.status !== 'Upload failed')
  const [selected, setSelected] = useState([])
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  function toggle(id) { setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]) }
  async function runCompare() {
    if (selected.length < 2) return
    setLoading(true); setError(''); setResult(null)
    try { const response = await compareDocuments(selected); setResult(response.data || {}) }
    catch (requestError) { setError(getApiError(requestError)) }
    finally { setLoading(false) }
  }
  const selectedDocs = candidates.filter((doc) => selected.includes(doc.id))
  const similar = result?.similarities || result?.similar_information || result?.similar || []
  const different = result?.differences || result?.different_information || []
  const conflicts = result?.potential_conflicts || result?.disagreements || result?.conflicts || []
  return <div className="feature-page compare-page"><div className="section-intro"><div><div className="eyebrow">CROSS-DOCUMENT ANALYSIS</div><h2>Compare with context.</h2><p>Review shared details, differences, and potential conflicts with evidence on both sides.</p></div><span className="search-page-icon"><GitCompareArrows size={19} /></span></div>
    <section className="compare-picker panel"><div className="compare-picker-heading"><div><h3>Select documents</h3><p>Choose at least two connected files to compare.</p></div><span className="selection-count">{selected.length} selected</span></div>{candidates.length ? <div className="compare-doc-list">{candidates.map((doc) => <label className={`compare-doc-option ${selected.includes(doc.id) ? 'option-selected' : ''}`} key={doc.id}><input type="checkbox" checked={selected.includes(doc.id)} onChange={() => toggle(doc.id)} /><span className="file-icon"><FileText size={15} /></span><span><strong>{doc.name}</strong><small>{doc.pages ?? 'Page count unavailable'} pages · {doc.status}</small></span><span className="check-mark"><Check size={13} /></span></label>)}</div> : <p className="empty-connected">No connected documents are available. Demo rows cannot be used as evidence.</p>}<div className="compare-picker-bottom"><span><Scale size={14} /> Conflicts are potential and require human review.</span><button className="button button-primary" disabled={selected.length < 2 || loading} onClick={runCompare}><GitCompareArrows size={15} />{loading ? 'Comparing...' : 'Compare documents'}</button></div></section>
    {error && <div className="inline-alert" role="alert"><AlertCircle size={16} /><span><strong>Comparison unavailable.</strong> {error} No comparison was generated.</span></div>}{loading && <div className="summary-loading"><span className="spinner" />Comparing selected documents...</div>}
    {result && <><div className="compare-pair-strip">{selectedDocs.map((doc, index) => <span key={doc.id} className="compare-pair"><FileText size={14} />{doc.name}{index < selectedDocs.length - 1 && <ArrowLeftRight size={14} />}</span>)}</div><div className="compare-results-grid"><section className="compare-result-block similar-block"><div className="compare-result-heading"><span><Plus size={16} /></span><div><h3>Similar information</h3><small>{similar.length} findings</small></div></div>{similar.length ? similar.map((item, index) => <article className="finding-row" key={index}><p>{textOf(item)}</p><Evidence sources={item.sources || item.citations || []} /></article>) : <p className="not-returned">No similar information was returned.</p>}</section><section className="compare-result-block different-block"><div className="compare-result-heading"><span><ArrowLeftRight size={16} /></span><div><h3>Different information</h3><small>{different.length} findings</small></div></div>{different.length ? different.map((item, index) => <article className="finding-row" key={index}><p>{textOf(item)}</p><Evidence sources={item.sources || item.citations || []} /></article>) : <p className="not-returned">No differences were returned.</p>}</section><section className="compare-result-block conflict-block"><div className="compare-result-heading"><span><AlertCircle size={16} /></span><div><h3>Potential conflicts</h3><small>Unverified · human review recommended</small></div></div>{conflicts.length ? conflicts.map((item, index) => <article className="finding-row" key={index}><span className="potential-tag">POTENTIAL CONFLICT</span><p>{textOf(item)}</p><Evidence sources={item.sources || item.citations || []} /></article>) : <p className="not-returned">No potential conflicts were returned.</p>}</section></div></>}
    {!result && !loading && <div className="compare-empty"><span><GitCompareArrows size={20} /></span><strong>Side-by-side analysis</strong><p>Choose your documents above. Findings and page references will be shown only when provided by the API.</p></div>}
  </div>
}