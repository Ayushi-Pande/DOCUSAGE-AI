import { useState } from 'react'
import { AlertCircle, CalendarDays, Download, FileText, Hash, ListChecks, Sparkles } from 'lucide-react'
import useApp from '../hooks/useApp.js'
import { getDocumentSummary } from '../services/documentService.js'
import { getApiError } from '../services/api.js'

const claimText = (claim) => typeof claim === 'string' ? claim : claim.text || claim.claim || claim.summary || ''
const sourcesOf = (claim) => typeof claim === 'object' ? claim.citations || claim.sources || [] : []

function ClaimList({ items }) {
  if (!items?.length) return <p className="not-returned">Not supplied by the API.</p>
  return <ul className="claim-list">{items.map((claim, index) => <li key={index}><span>{claimText(claim)}</span>{sourcesOf(claim).map((source, sourceIndex) => <span className="claim-citation" key={sourceIndex}><FileText size={11} />{source.document_name || source.document || 'Source'}{source.page || source.page_number ? ` · p. ${source.page || source.page_number}` : ''}</span>)}</li>)}</ul>
}

export default function Summaries() {
  const { documents } = useApp()
  const connectedDocs = documents.filter((doc) => !doc.demo && doc.status !== 'Upload failed')
  const [documentId, setDocumentId] = useState('')
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const selectedDoc = connectedDocs.find((doc) => doc.id === documentId)

  async function generateSummary() {
    if (!selectedDoc || loading) return
    setLoading(true); setError(''); setSummary(null); setNotice('')
    try { const response = await getDocumentSummary(documentId); setSummary(response.data || {}) }
    catch (requestError) { setError(getApiError(requestError)) }
    finally { setLoading(false) }
  }

  function exportText() {
    if (!summary) return
    const body = typeof summary === 'string' ? summary : [summary.executive_summary || summary.summary, ...(summary.claims || []), ...(summary.important_facts || summary.facts || []), ...(summary.numbers_and_dates || summary.numbers || []), ...(summary.exceptions || summary.conditions || [])].map((item) => typeof item === 'string' ? item : item.text || item.claim || JSON.stringify(item)).filter(Boolean).join('\n\n')
    if (!body.trim()) { setNotice('The API response did not contain summary text to export.'); return }
    const url = URL.createObjectURL(new Blob([`DOCUSAGE AI SUMMARY\n${selectedDoc?.name || ''}\n\n${body}`], { type: 'text/plain' }))
    const anchor = Object.assign(document.createElement('a'), { href: url, download: `${selectedDoc?.name?.replace(/\.pdf$/i, '') || 'summary'}-summary.txt` })
    anchor.click(); URL.revokeObjectURL(url)
  }

  const executive = typeof summary === 'string' ? summary : summary?.executive_summary || summary?.summary || (summary?.claims || []).map(claimText).join('\n\n')
  return <div className="feature-page summary-page"><div className="section-intro"><div><div className="eyebrow">SYNTHESIS</div><h2>Summaries with receipts.</h2><p>Generate a structured summary from a connected document, with source references from the API.</p></div><span className="search-page-icon"><ListChecks size={19} /></span></div>
    <section className="summary-config panel"><div className="summary-config-copy"><span className="summary-config-icon"><Sparkles size={17} /></span><div><h3>Choose a document</h3><p>Only documents available through the connected backend can be summarized.</p></div></div><div className="summary-actions"><label className="select-wrap summary-select"><FileText size={15} /><select aria-label="Select a document to summarize" value={documentId} onChange={(event) => { setDocumentId(event.target.value); setSummary(null); setError('') }}><option value="">Select a document...</option>{connectedDocs.map((doc) => <option value={doc.id} key={doc.id}>{doc.name}</option>)}</select></label><button className="button button-primary" onClick={generateSummary} disabled={!selectedDoc || loading}><Sparkles size={15} />{loading ? 'Generating...' : 'Generate summary'}</button></div></section>
    {error && <div className="inline-alert" role="alert"><AlertCircle size={16} /><span><strong>Summary unavailable.</strong> {error} No summary or citations were generated.</span></div>}{notice && <div className="inline-alert"><AlertCircle size={16} /><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
    {loading && <div className="summary-loading"><span className="spinner" />Requesting a source-grounded summary...</div>}
    {!summary && !loading && <div className="summary-placeholder"><span><FileText size={22} /></span><h3>{connectedDocs.length ? 'Select a document to begin' : 'No connected documents yet'}</h3><p>{connectedDocs.length ? 'Summary sections and citations will appear here only after a successful API response.' : 'Upload a PDF and connect the backend before requesting a summary. Demo examples are not used as source material.'}</p><div className="summary-outline"><span><Sparkles size={14} /> Executive summary</span><span><Hash size={14} /> Key facts &amp; figures</span><span><CalendarDays size={14} /> Dates &amp; conditions</span></div></div>}
    {summary && <div className="summary-result"><div className="summary-result-top"><div><span className="api-result-tag">API RESPONSE</span><h3>{selectedDoc?.name}</h3></div><button className="button button-secondary" onClick={exportText}><Download size={15} /> Export TXT</button></div><section className="summary-block executive-block"><div className="summary-block-title"><Sparkles size={15} /><h3>Executive summary</h3></div><p>{executive || 'Not supplied by the API.'}</p>{summary.executive_summary_citations?.map((source, index) => <span className="claim-citation" key={index}><FileText size={11} />{source.document_name || selectedDoc?.name}{source.page ? ` · p. ${source.page}` : ''}</span>)}{!summary.executive_summary && !summary.summary && summary.claims?.length > 0 && <ClaimList items={summary.claims} />}</section><div className="summary-grid"><section className="summary-block"><div className="summary-block-title"><ListChecks size={15} /><h3>Important facts</h3></div><ClaimList items={summary.important_facts || summary.facts} /></section><section className="summary-block"><div className="summary-block-title"><Hash size={15} /><h3>Numbers &amp; dates</h3></div><ClaimList items={summary.numbers_and_dates || summary.numbers || summary.dates} /></section><section className="summary-block"><div className="summary-block-title"><AlertCircle size={15} /><h3>Exceptions &amp; conditions</h3></div><ClaimList items={summary.exceptions || summary.conditions} /></section></div></div>}
  </div>
}