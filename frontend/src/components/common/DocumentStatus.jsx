export default function DocumentStatus({ status }) {
  const tone = status === 'Ready' ? 'success' : status === 'Processing' ? 'processing' : status === 'Upload queued' ? 'queued' : 'demo'
  return <span className={`status-pill status-${tone}`}><i />{status}</span>
}