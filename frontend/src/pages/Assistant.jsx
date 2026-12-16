import { useEffect, useRef, useState } from 'react'
import { AlertCircle, ArrowUp, Bot, ChevronDown, FileText, Plus, Sparkles } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import useApp from '../hooks/useApp.js'
import CitationCard from '../components/chat/CitationCard.jsx'
import { askQuestion } from '../services/chatService.js'
import { getApiError } from '../services/api.js'

const suggestions = ['What are the key findings?', 'Summarize the main risks', 'Find dates and deadlines']

export default function Assistant() {
  const { documents } = useApp()
  const location = useLocation()
  const [input, setInput] = useState(location.state?.question || '')
  const [messages, setMessages] = useState([])
  const [selectedDocs, setSelectedDocs] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [activeCitation, setActiveCitation] = useState(null)
  const endRef = useRef(null)
  const reduceMotion = useReducedMotion()
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages, loading])

  async function sendQuestion(text = input) {
    const question = text.trim()
    if (!question || loading) return
    setMessages((current) => [...current, { role: 'user', text: question }])
    setInput('')
    setError('')
    setLoading(true)
    try {
      const response = await askQuestion(question, selectedDocs)
      const data = response.data || {}
      const answer = data.answer || data.response
      if (typeof answer !== 'string' || !answer.trim()) {
        const emptyResponseError = new Error('The API responded without answer text. Retry the request or check the backend response.')
        emptyResponseError.code = 'ERR_EMPTY_API_ANSWER'
        throw emptyResponseError
      }
      const returnedCitations = data.citations || data.sources
      const citations = Array.isArray(returnedCitations) ? returnedCitations : []
      setMessages((current) => [...current, { role: 'assistant', text: answer, citations, verified: true }])
    } catch (requestError) {
      const message = requestError.code === 'ERR_EMPTY_API_ANSWER' ? requestError.message : getApiError(requestError)
      setError(message)
      setMessages((current) => [...current, { role: 'error', text: 'No answer was generated. The API request did not complete.', retryQuestion: question }])
    } finally { setLoading(false) }
  }

  function handleSubmit(event) { event.preventDefault(); sendQuestion() }
  function toggleDocument(id) { setSelectedDocs((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]) }

  return <div className="feature-page assistant-page">
    <div className="assistant-topline"><div><div className="eyebrow">RESEARCH COPILOT</div><h2>Ask across your library</h2><p>Answers are only as trustworthy as their evidence.</p></div><span className="demo-mode-pill"><i /> DEMO MODE</span></div>
    <div className="assistant-workspace"><section className="chat-main"><div className="chat-status"><span className="chat-bot-icon"><Bot size={17} /></span><span><strong>DOCUSAGE assistant</strong><small>Backend connection not verified</small></span><span className="chat-status-right"><i /> Not connected</span></div>
      <div className="chat-scroll"><div className="chat-welcome"><span className="welcome-spark"><Sparkles size={18} /></span><h3>Good research begins with a better question.</h3><p>Ask about your documents. When the API is available, responses and citations will come from your source material.</p><div className="suggestion-list">{suggestions.map((item) => <button key={item} onClick={() => setInput(item)}>{item}<ArrowUp size={13} /></button>)}</div></div>
        {messages.map((message, index) => <motion.div key={`${message.role}-${index}`} className={`chat-message message-${message.role}`} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={reduceMotion ? { duration: 0 } : { duration: 0.24, delay: Math.min(index * 0.025, 0.12) }}><span className="message-avatar">{message.role === 'user' ? 'JD' : message.role === 'error' ? <AlertCircle size={15} /> : <Sparkles size={15} />}</span><div className="message-content"><span className="message-author">{message.role === 'user' ? 'You' : message.role === 'error' ? 'Request status' : 'DOCUSAGE AI'}</span><p>{message.text}</p>{message.role === 'error' && <button className="assistant-retry" type="button" onClick={() => sendQuestion(message.retryQuestion)} disabled={loading}>Retry request</button>}{message.role === 'assistant' && message.citations.length > 0 && <div className="message-citations"><span className="citation-label">SOURCES RETURNED BY API</span>{message.citations.map((source, i) => <CitationCard source={source} key={i} onClick={() => setActiveCitation(source)} />)}</div>}</div></motion.div>)}
        {loading && <motion.div className="chat-message message-assistant" initial={reduceMotion ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={reduceMotion ? { duration: 0 } : { duration: 0.2 }}><span className="message-avatar"><Sparkles size={15} /></span><div className="message-content"><span className="message-author">DOCUSAGE AI</span><div className="typing-indicator"><i /><i /><i /><span>Thinking through the request</span></div></div></motion.div>}
        <div ref={endRef} />
      </div>
      {error && <div className="chat-error"><AlertCircle size={15} /><span>{error}</span><button onClick={() => setError('')}>Dismiss</button></div>}
      <form className="chat-composer" onSubmit={handleSubmit}><textarea rows="1" value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendQuestion() } }} placeholder="Ask a question about your documents..." aria-label="Message DOCUSAGE AI" /><div className="composer-bottom"><div className="composer-meta"><label className="document-filter"><FileText size={14} /><select aria-label="Select documents" value="" onChange={(event) => event.target.value && toggleDocument(event.target.value)}><option value="">Add document filter</option>{documents.filter((doc) => !doc.demo).map((doc) => <option key={doc.id} value={doc.id}>{doc.name}</option>)}</select><ChevronDown size={12} /></label>{selectedDocs.length > 0 && <span>{selectedDocs.length} selected</span>}</div><button className="send-button" type="submit" disabled={!input.trim() || loading} aria-label="Send message"><ArrowUp size={17} /></button></div></form>
      <div className="chat-disclaimer">DEMO MODE <span>·</span> This assistant does not produce demo answers. Responses appear only when the connected API returns them.</div>
    </section>
    <aside className="evidence-sidebar"><div className="evidence-heading"><span><FileText size={16} /></span><div><strong>Evidence panel</strong><small>Inspect source citations</small></div></div>{activeCitation ? <div className="evidence-detail"><div className="evidence-doc-icon"><FileText size={19} /></div><span className="evidence-overline">SOURCE DETAIL</span><h3>{activeCitation.document_name || activeCitation.document || activeCitation.filename || 'Source document'}</h3><p className="evidence-page">Page {activeCitation.page ?? activeCitation.page_number ?? 'not provided'}</p><blockquote>{activeCitation.text || activeCitation.excerpt || activeCitation.content || 'No supporting excerpt was returned.'}</blockquote><button className="text-button" onClick={() => setActiveCitation(null)}>Clear selection</button></div> : <div className="evidence-empty"><span className="evidence-empty-icon"><FileText size={20} /></span><strong>Citations appear here</strong><p>Once a connected API returns source citations, select one to inspect its evidence.</p><span className="evidence-lock"><Plus size={12} /> Source-linked answers</span></div>}</aside></div>
  </div>
}