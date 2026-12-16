import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, ArrowDownWideNarrow, Check, Download, Eye, FileText, RefreshCw, Search, Trash2 } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import useApp from '../hooks/useApp.js'
import UploadZone from '../components/documents/UploadZone.jsx'
import DocumentStatus from '../components/common/DocumentStatus.jsx'
import Modal from '../components/common/Modal.jsx'
import { getDocuments, uploadDocument } from '../services/documentService.js'
import { getApiError } from '../services/api.js'

const formatSize = (bytes) => bytes < 1024 * 1024 ? `${bytes > 0 ? Math.max(1, Math.ceil(bytes / 1024)) : 0} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`

function normalizeStatus(status) {
  const value = String(status || '').trim().toLowerCase()
  if (value.includes('demo')) return 'Demo data'
  if (value.includes('fail') || value.includes('error') || value.includes('reject')) return 'Upload failed'
  if (value === 'uploading') return 'Uploading'
  if (value.includes('ready') || value.includes('complete') || value.includes('processed') || value.includes('success')) return 'Ready'
  if (value.includes('process') || value.includes('queue') || value.includes('pending') || value.includes('upload')) return 'Processing'
  return status || 'Processing'
}

function downloadOriginal(doc) {
  if (!doc.file) return
  const url = URL.createObjectURL(doc.file)
  const anchor = Object.assign(document.createElement('a'), { href: url, download: doc.name })
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function DocumentActions({ doc, onDetails, onDelete, onRetry }) {
  return <div className="row-actions">
    <button className="icon-button" type="button" title="View document details" aria-label={`View details for ${doc.name}`} onClick={(event) => { event.stopPropagation(); onDetails() }}><Eye size={16} /></button>
    <button className="icon-button" type="button" title={doc.file ? 'Download original PDF' : 'Download unavailable: original file is not available in this session'} aria-label={doc.file ? `Download ${doc.name}` : `Download unavailable for ${doc.name}`} disabled={!doc.file} onClick={(event) => { event.stopPropagation(); downloadOriginal(doc) }}><Download size={15} /></button>
    {doc.status === 'Upload failed' && doc.file && <button className="icon-button" type="button" title="Retry upload" aria-label={`Retry upload for ${doc.name}`} onClick={(event) => { event.stopPropagation(); onRetry() }}><RefreshCw size={15} /></button>}
    <button className="icon-button danger-hover" type="button" title="Remove from this workspace view" aria-label={`Remove ${doc.name} from this view`} onClick={(event) => { event.stopPropagation(); onDelete() }}><Trash2 size={15} /></button>
  </div>
}

export default function Documents() {
  const { documents, setDocuments } = useApp()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All documents')
  const [sortBy, setSortBy] = useState('recent')
  const [selected, setSelected] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [connectionError, setConnectionError] = useState('')
  const [libraryError, setLibraryError] = useState('')
  const [loadingLibrary, setLoadingLibrary] = useState(true)
  const reduceMotion = useReducedMotion()
  const filtered = useMemo(() => {
    const matchesStatus = (doc) => filter === 'All documents'
      || (filter === 'Processing' && ['Processing', 'Uploading', 'Upload queued'].includes(doc.status))
      || doc.status === filter
    const matches = documents.filter((doc) => doc.name.toLowerCase().includes(query.toLowerCase()) && matchesStatus(doc))
    if (sortBy === 'name') matches.sort((a, b) => a.name.localeCompare(b.name))
    if (sortBy === 'size') matches.sort((a, b) => b.size - a.size)
    if (sortBy === 'pages') matches.sort((a, b) => (b.pages || 0) - (a.pages || 0))
    return matches
  }, [documents, query, filter, sortBy])

  useEffect(() => {
    let active = true
    getDocuments().then(({ data }) => {
      if (!active) return
      const records = Array.isArray(data) ? data : data.documents || data.items || []
      const fetchedDocuments = records.map((record) => ({
        id: String(record.id ?? record.document_id),
        name: record.name || record.filename || record.file_name || 'Untitled document',
        size: record.size ?? record.file_size ?? 0,
        pages: record.pages ?? record.page_count ?? null,
        status: normalizeStatus(record.status),
        date: record.uploaded_at ? new Date(record.uploaded_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Recently',
        demo: false,
      }))
      setDocuments((current) => {
        const localFiles = current.filter((doc) => doc.file)
        const fetchedIds = new Set(fetchedDocuments.map((doc) => doc.id))
        return [...localFiles.filter((doc) => !fetchedIds.has(doc.id)), ...fetchedDocuments]
      })
      setConnectionError('')
      setLibraryError('')
    }).catch((error) => {
      if (active) setLibraryError(getApiError(error))
    }).finally(() => { if (active) setLoadingLibrary(false) })
    return () => { active = false }
  }, [setDocuments])

  async function uploadPendingFile(localId, file) {
    try {
      const response = await uploadDocument(file, (event) => {
        const progress = event.total ? Math.round((event.loaded / event.total) * 100) : null
        setDocuments((current) => current.map((doc) => doc.id === localId ? { ...doc, progress } : doc))
      })
      const result = response.data || {}
      setDocuments((current) => current.map((doc) => doc.id === localId ? { ...doc, id: String(result.id ?? result.document_id ?? localId), pages: result.pages ?? result.page_count ?? null, status: normalizeStatus(result.status), progress: 100 } : doc))
    } catch (error) {
      setDocuments((current) => current.map((doc) => doc.id === localId ? { ...doc, status: 'Upload failed', progress: null } : doc))
      setConnectionError(getApiError(error))
    }
  }

  async function addFiles(files) {
    setConnectionError('')
    for (const file of files) {
      const localId = `local-${Date.now()}-${Math.random().toString(16).slice(2)}`
      const draft = { id: localId, name: file.name, size: file.size, pages: null, status: 'Uploading', date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), progress: 0, file, demo: false }
      setDocuments((current) => [draft, ...current])
      await uploadPendingFile(localId, file)
    }
  }

  async function retryUpload(doc) {
    if (!doc.file || doc.status !== 'Upload failed') return
    setConnectionError('')
    setDocuments((current) => current.map((item) => item.id === doc.id ? { ...item, status: 'Uploading', progress: 0 } : item))
    await uploadPendingFile(doc.id, doc.file)
  }

  function removeDocument() {
    if (!pendingDelete) return
    setDocuments((current) => current.filter((doc) => doc.id !== pendingDelete.id))
    if (selected?.id === pendingDelete.id) setSelected(null)
    setPendingDelete(null)
  }

  return <div className="feature-page documents-page">
    <div className="section-intro"><div><div className="eyebrow">LIBRARY <span className="eyebrow-dot">/</span> {documents.length} FILES</div><h2>My documents</h2><p>Your files stay yours. Processing only starts when the API is connected.</p></div><div className="library-summary"><span className="summary-icon"><FileText size={17} /></span><span><strong>{documents.length}</strong><small>in library</small></span></div></div>
    <UploadZone onFiles={addFiles} />
    {connectionError && <div className="inline-alert" role="alert"><AlertCircle size={16} /><span><strong>Upload could not complete.</strong> {connectionError} Files remain marked as failed and were not processed.</span><button onClick={() => setConnectionError('')} aria-label="Dismiss error">×</button></div>}
    {libraryError && <div className="inline-alert" role="status"><AlertCircle size={16} /><span><strong>API library unavailable.</strong> {libraryError} The sample rows below are illustrative and are not connected documents.</span><button onClick={() => setLibraryError('')} aria-label="Dismiss connection notice">×</button></div>}
    <section className="panel library-panel"><div className="library-toolbar"><div><h3>All documents</h3><span>{filtered.length} files</span></div><div className="library-controls"><label className="field-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter by name..." aria-label="Search documents by name" /></label><label className="select-wrap"><ArrowDownWideNarrow size={14} /><select aria-label="Filter by document status" value={filter} onChange={(event) => setFilter(event.target.value)}><option>All documents</option><option>Demo data</option><option>Processing</option><option>Ready</option><option>Upload failed</option></select></label><label className="select-wrap sort-select"><span className="sort-label">Sort</span><select aria-label="Sort documents" value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="recent">Recent order</option><option value="name">Name A–Z</option><option value="size">Largest first</option><option value="pages">Most pages</option></select></label></div></div>
      <div className="table-scroll"><table className="data-table document-table"><thead><tr><th>FILE NAME</th><th>FILE SIZE</th><th>PAGES</th><th>STATUS</th><th>UPLOADED</th><th aria-label="Actions" /></tr></thead><tbody>{filtered.map((doc, index) => <motion.tr key={doc.id} className={selected?.id === doc.id ? 'row-selected' : ''} onClick={() => setSelected(doc)} initial={reduceMotion ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={reduceMotion ? { duration: 0 } : { duration: 0.22, delay: Math.min(index * 0.025, 0.12) }}><td><span className="file-cell"><span className="file-icon"><FileText size={16} /></span><span><strong>{doc.name}</strong>{doc.demo && <small className="sample-tag">DEMO SAMPLE</small>}</span></span></td><td>{formatSize(doc.size)}</td><td>{doc.pages ?? <span className="unknown-value">—</span>}</td><td><DocumentStatus status={doc.status} />{doc.status === 'Uploading' && <span className="upload-progress"><i style={{ width: `${doc.progress ?? 0}%` }} /></span>}</td><td>{doc.date}</td><td><DocumentActions doc={doc} onDetails={() => setSelected(doc)} onDelete={() => setPendingDelete(doc)} onRetry={() => retryUpload(doc)} /></td></motion.tr>)}</tbody></table></div>
      <div className="mobile-document-list" aria-label="Document cards">{filtered.map((doc, index) => <motion.article key={doc.id} className="mobile-document-card" initial={reduceMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={reduceMotion ? { duration: 0 } : { duration: 0.2, delay: Math.min(index * 0.025, 0.12) }}><button className="mobile-document-open" type="button" onClick={() => setSelected(doc)}><span className="file-icon"><FileText size={17} /></span><span className="mobile-document-name"><strong>{doc.name}</strong>{doc.demo && <small className="sample-tag">DEMO SAMPLE</small>}</span><Eye size={16} /></button><div className="mobile-document-meta"><span>{formatSize(doc.size)}</span><span>{doc.pages ?? 'Pages n/a'}{doc.pages ? ' pages' : ''}</span><DocumentStatus status={doc.status} /></div>{doc.status === 'Uploading' && <span className="upload-progress"><i style={{ width: `${doc.progress ?? 0}%` }} /></span>}<DocumentActions doc={doc} onDetails={() => setSelected(doc)} onDelete={() => setPendingDelete(doc)} onRetry={() => retryUpload(doc)} /></motion.article>)}</div>
      {filtered.length === 0 && <div className="table-empty"><Search size={19} /><strong>{loadingLibrary ? 'Loading document library' : 'No matching documents'}</strong><span>{loadingLibrary ? 'Checking the connected API...' : 'Try a different search or filter.'}</span></div>}
    </section>
    <Modal open={Boolean(selected)} title="Document details" onClose={() => setSelected(null)} footer={<><button className="button button-secondary" type="button" disabled={!selected?.file} title={selected?.file ? 'Download original PDF' : 'Download unavailable: original file is not available in this session'} onClick={() => selected && downloadOriginal(selected)}><Download size={15} />{selected?.file ? 'Download original' : 'Download unavailable'}</button><button className="button button-secondary" onClick={() => setSelected(null)}>Close</button></>}>{selected && <div className="detail-list"><div className="detail-file"><span className="file-icon large"><FileText size={19} /></span><span><strong>{selected.name}</strong><small>{selected.demo ? 'Sample document · not uploaded to the API' : selected.file ? 'Original PDF available in this session' : 'PDF document · original unavailable in this session'}</small></span></div><div><span>Status</span><DocumentStatus status={selected.status} /></div><div><span>File size</span><strong>{formatSize(selected.size)}</strong></div><div><span>Pages</span><strong>{selected.pages ?? 'Not available'}</strong></div><div><span>Added</span><strong>{selected.date}</strong></div>{selected.demo && <p className="detail-note"><Check size={14} /> This row is illustrative demo data. No document content is available.</p>}</div>}</Modal>
    <Modal open={Boolean(pendingDelete)} title="Delete document?" onClose={() => setPendingDelete(null)} footer={<><button className="button button-secondary" onClick={() => setPendingDelete(null)}>Cancel</button><button className="button button-danger" onClick={removeDocument}><Trash2 size={15} /> Delete file</button></>}>{pendingDelete && <p className="modal-copy">“{pendingDelete.name}” will be removed from this workspace view. This does not delete a file from any connected backend.</p>}</Modal>
  </div>
}