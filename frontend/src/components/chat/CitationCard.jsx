import { FileText, Quote } from 'lucide-react'

export default function CitationCard({ source, onClick }) {
  const name = source.document_name || source.document || source.filename || 'Source document'
  const page = source.page ?? source.page_number
  const text = source.text || source.excerpt || source.content || 'No supporting excerpt was returned.'
  return <button className="citation-card" onClick={onClick}><span className="citation-top"><span><FileText size={13} />{name}</span><b>{page ? `p. ${page}` : 'Page unavailable'}</b></span><span className="citation-quote"><Quote size={12} />{text}</span></button>
}