export default function StatCard({ icon: Icon, label, value, note, tone = 'violet' }) {
  return <article className="stat-card"><span className={`stat-icon tone-${tone}`}><Icon size={18} /></span><div className="stat-copy"><span>{label}</span><strong>{value}</strong><small>{note}</small></div></article>
}