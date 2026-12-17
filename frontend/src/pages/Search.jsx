import { useMemo, useState } from 'react'
import { AlertCircle, ArrowRight, FileSearch, FileText, Search as SearchIcon, SlidersHorizontal, Sparkles } from 'lucide-react'
import useApp from '../hooks/useApp.js'
import { searchDocuments } from '../services/searchService.js'
import { getApiError } from '../services/api.js'

const modes = [{ id: 'hybrid', label: 'Hybrid', hint: 'Keyword + meaning' }, { id: 'keyword', label: 'Keyword', hint: 'Exact terms' }, { id: 'semantic', label: 'Semantic', hint: 'Conceptual match' }]
const resultArray = (data) => (Array.isArray(data) ? data : data.results || data.matches || [])
  .map((result) => ({ ...result, ...(result.source || {}) }))

function Highlight({ text, term }) {
  if (!term) return text
  const chunks = String(text).split(new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'))
  return chunks.map((part, index) => part.toLowerCase() === term.toLowerCase() ? <mark key={index}>{part}</mark> : part)
}

export default function Search() {
  const { documents } = useApp()
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState('hybrid')
  const [selectedDocs, setSelectedDocs] = useState([])
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const availableDocs = useMemo(() => documents.filter((doc) => !doc.demo), [documents])

  async function runSearch(event) {
    event.preventDefault()
    if (!query.trim() || loading) return
    setLoading(true); setError(''); setResults(null)
    try { const response = await searchDocuments(query.trim(), mode, selectedDocs); setResults(resultArray(response.data)) }
    catch (requestError) { setError(getApiError(requestError)) }
    finally { setLoading(false) }
  }

  return <div className="feature-page search-page"><div className="section-intro"><div><div className="eyebrow">DISCOVER</div><h2>Find the detail that matters.</h2><p>Search across your connected documents and inspect matching evidence.</p></div><span className="search-page-icon"><FileSearch size={19} /></span></div>
    <form className="search-box panel" onSubmit={runSearch}><div className="search-input-row"><SearchIcon size={20} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search facts, topics, phrases..." aria-label="Search documents" /><button className="button button-primary" type="submit" disabled={!query.trim() || loading}>{loading ? 'Searching...' : 'Search'}<ArrowRight size={15} /></button></div><div className="search-options"><div className="mode-switch" role="group" aria-label="Search mode">{modes.map((item) => <button type="button" key={item.id} className={mode === item.id ? 'mode-active' : ''} onClick={() => setMode(item.id)}><strong>{item.label}</strong><small>{item.hint}</small></button>)}</div><label className="search-doc-filter"><SlidersHorizontal size={14} /><select aria-label="Filter search by document" value={selectedDocs[0] || ''} onChange={(event) => setSelectedDocs(event.target.value ? [event.target.value] : [])}><option value="">All connected documents</option>{availableDocs.map((doc) => <option value={doc.id} key={doc.id}>{doc.name}</option>)}</select></label></div></form>
    <div className="search-results-heading"><div><h3>{results ? `${results.length} results` : 'Search results'}</h3><p>{results ? `Returned by API for “${query}”` : 'Results will appear here after a search.'}</p></div>{results && <span className="api-result-tag">API RESULTS</span>}</div>
    {error && <div className="inline-alert" role="alert"><AlertCircle size={16} /><span><strong>Search unavailable.</strong> {error} No results were generated.</span></div>}
    {loading && <div className="search-loading"><span className="spinner" />Searching connected documents...</div>}
    {results?.length > 0 && <div className="search-result-list">{results.map((result, index) => { const evidence = result.text || result.excerpt || result.content || result.snippet || ''; const docName = result.document_name || result.document || result.filename || 'Document'; return <article className="search-result panel" key={result.id || `${docName}-${index}`}><div className="result-top"><span className="result-file"><FileText size={15} />{docName}</span><span className="result-page">Page {result.page ?? result.page_number ?? '—'}</span>{typeof result.score === 'number' && <span className="relevance-score">{Math.round(result.score * (result.score <= 1 ? 100 : 1))}% relevant</span>}</div><p className="result-evidence"><Highlight text={evidence} term={query} /></p><div className="result-bottom"><span><Sparkles size={13} /> Evidence returned by {mode} search</span>{result.score != null && <span>Relevance supplied by API</span>}</div></article>})}</div>}
    {results?.length === 0 && <div className="result-empty"><FileSearch size={22} /><strong>No matches returned</strong><span>Try another phrase or broaden your document filter.</span></div>}
    {!results && !loading && !error && <div className="search-empty"><span className="search-empty-mark"><SearchIcon size={20} /></span><strong>Evidence-led search</strong><p>Choose a search mode and query. Search results and relevance scores are only shown when supplied by the backend.</p><div className="search-mode-summary">{modes.map((item) => <span key={item.id}><i className={item.id === mode ? 'mode-dot-active' : ''} />{item.label}</span>)}</div></div>}
  </div>
}