import { FileText, Quote } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'

export default function CitationCard({ source, onClick }) {
  const reduceMotion = useReducedMotion()
  const name = source.document_name || source.document || source.filename || 'Source document'
  const page = source.page ?? source.page_number
  const text = source.text || source.excerpt || source.content || 'No supporting excerpt was returned.'
  return <motion.button className="citation-card" onClick={onClick} initial={reduceMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} whileHover={reduceMotion ? undefined : { y: -2 }} transition={reduceMotion ? { duration: 0 } : { duration: 0.22 }}><span className="citation-top"><span><FileText size={13} />{name}</span><b>{page ? `p. ${page}` : 'Page unavailable'}</b></span><span className="citation-quote"><Quote size={12} />{text}</span></motion.button>
}