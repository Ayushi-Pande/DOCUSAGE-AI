import { useRef, useState } from 'react'
import { FileUp, FileWarning, UploadCloud } from 'lucide-react'

export default function UploadZone({ onFiles }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [notice, setNotice] = useState('')
  const acceptFiles = (files) => {
    const list = Array.from(files || [])
    const valid = list.filter((file) => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'))
    const rejected = list.length - valid.length
    setNotice(rejected ? `${rejected} non-PDF file${rejected === 1 ? '' : 's'} rejected. Only PDF files are accepted.` : '')
    if (valid.length) onFiles(valid)
  }
  return <div className={`upload-zone ${dragging ? 'is-dragging' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); acceptFiles(event.dataTransfer.files) }}>
    <input ref={inputRef} type="file" accept="application/pdf,.pdf" multiple hidden onChange={(event) => { acceptFiles(event.target.files); event.target.value = '' }} />
    <span className="upload-icon"><UploadCloud size={22} /></span><h3>Drop your PDFs here</h3><p>or choose files from your device</p><button className="button button-secondary" onClick={() => inputRef.current?.click()}><FileUp size={15} /> Browse files</button><small>PDF only · Multiple files supported</small>{notice && <span className="upload-warning"><FileWarning size={14} />{notice}</span>}
  </div>
}