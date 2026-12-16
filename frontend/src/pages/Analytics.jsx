import { useState } from 'react'
import { Activity, CalendarDays, Files, FileText, Search, Sparkles } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const rangeData = {
  'Last 7 days': {
    documents: [{ name: 'Mon', value: 2, pages: 120 }, { name: 'Tue', value: 3, pages: 180 }, { name: 'Wed', value: 1, pages: 90 }, { name: 'Thu', value: 5, pages: 320 }, { name: 'Fri', value: 4, pages: 270 }, { name: 'Sat', value: 6, pages: 410 }, { name: 'Sun', value: 3, pages: 220 }],
    searches: [{ name: 'Mon', searches: 8 }, { name: 'Tue', searches: 11 }, { name: 'Wed', searches: 9 }, { name: 'Thu', searches: 13 }, { name: 'Fri', searches: 16 }, { name: 'Sat', searches: 10 }, { name: 'Sun', searches: 12 }],
    metrics: { documents: '24', pages: '1,610', searches: '79', failed: '1' },
  },
  'Last 30 days': {
    documents: [{ name: 'Week 1', value: 28, pages: 1900 }, { name: 'Week 2', value: 31, pages: 2100 }, { name: 'Week 3', value: 35, pages: 2300 }, { name: 'Week 4', value: 34, pages: 2192 }],
    searches: [{ name: 'Week 1', searches: 50 }, { name: 'Week 2', searches: 55 }, { name: 'Week 3', searches: 61 }, { name: 'Week 4', searches: 61 }],
    metrics: { documents: '128', pages: '8,492', searches: '227', failed: '6' },
  },
  'Last 90 days': {
    documents: [{ name: 'Apr', value: 108, pages: 7200 }, { name: 'May', value: 126, pages: 8400 }, { name: 'Jun', value: 152, pages: 10010 }],
    searches: [{ name: 'Apr', searches: 189 }, { name: 'May', searches: 227 }, { name: 'Jun', searches: 244 }],
    metrics: { documents: '386', pages: '25,610', searches: '660', failed: '18' },
  },
}
const typeData = [{ name: 'Research', value: 42, color: '#123d2b' }, { name: 'Contracts', value: 26, color: '#a8b99a' }, { name: 'Reports', value: 21, color: '#d6b46a' }, { name: 'Other', value: 11, color: '#e5d7b6' }]
const tooltipStyle = { background: 'var(--surface)', border: '1px solid var(--border-strong)', borderRadius: 10, color: 'var(--text-strong)', boxShadow: 'var(--shadow)', fontSize: 12 }

export default function Analytics() {
  const [range, setRange] = useState('Last 30 days')
  const data = rangeData[range]
  return <div className="feature-page analytics-page"><div className="section-intro"><div><div className="eyebrow">WORKSPACE INSIGHTS <span className="demo-inline">· DEMO DATA</span></div><h2>Activity, in perspective.</h2><p>Illustrative analytics for the Northstar Labs demo workspace.</p></div><label className="select-wrap analytics-range"><CalendarDays size={14} /><select aria-label="Analytics time range" value={range} onChange={(event) => setRange(event.target.value)}><option>Last 7 days</option><option>Last 30 days</option><option>Last 90 days</option></select></label></div>
    <div className="demo-notice analytics-notice"><Sparkles size={15} /><span><strong>DEMO DATA</strong> All charts and figures on this page are sample data and do not reflect production activity.</span></div>
    <div className="analytics-kpis"><div className="analytics-kpi"><span><Files size={15} /></span><small>Documents processed</small><strong>{data.metrics.documents}</strong><em>Illustrative</em></div><div className="analytics-kpi"><span><FileText size={15} /></span><small>Pages processed</small><strong>{data.metrics.pages}</strong><em>Illustrative</em></div><div className="analytics-kpi"><span><Search size={15} /></span><small>Searches in range</small><strong>{data.metrics.searches}</strong><em>Illustrative</em></div><div className="analytics-kpi error-kpi"><span><Activity size={15} /></span><small>Failed processing</small><strong>{data.metrics.failed}</strong><em>Illustrative demo data</em></div></div>
    <div className="analytics-grid"><section className="panel analytics-chart wide-chart"><div className="panel-heading"><div><h3>Documents &amp; pages processed</h3><p>Sample volume · {range}</p></div><span className="chart-badge"><i /> Demo</span></div><ResponsiveContainer width="100%" height={240}><AreaChart data={data.documents} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}><defs><linearGradient id="docsGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#123d2b" stopOpacity={0.2} /><stop offset="100%" stopColor="#123d2b" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="rgba(101,81,41,.12)" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#77796d', fontSize: 11 }} dy={8} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#77796d', fontSize: 11 }} /><Tooltip contentStyle={tooltipStyle} /><Area type="monotone" dataKey="value" name="Documents" stroke="#123d2b" strokeWidth={2} fill="url(#docsGradient)" /><Area type="monotone" dataKey="pages" name="Pages" stroke="#d6b46a" strokeWidth={2} fill="transparent" /></AreaChart></ResponsiveContainer><div className="chart-legend"><span><i className="legend-green" />Documents</span><span><i className="legend-mint" />Pages</span></div></section>
      <section className="panel analytics-chart"><div className="panel-heading"><div><h3>Search activity</h3><p>Sample volume · {range}</p></div><span className="chart-mini-icon"><Search size={15} /></span></div><ResponsiveContainer width="100%" height={240}><BarChart data={data.searches} margin={{ top: 12, right: 0, bottom: 0, left: -22 }}><CartesianGrid stroke="rgba(101,81,41,.12)" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#77796d', fontSize: 11 }} dy={8} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#77796d', fontSize: 11 }} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="searches" name="Searches" fill="#d6b46a" radius={[5, 5, 0, 0]} maxBarSize={24} /></BarChart></ResponsiveContainer></section>
      <section className="panel analytics-chart type-chart"><div className="panel-heading"><div><h3>Document types</h3><p>Illustrative library mix</p></div></div><div className="type-chart-content"><div className="type-pie"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={typeData} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="92%" paddingAngle={4} stroke="none">{typeData.map((item) => <Cell key={item.name} fill={item.color} />)}</Pie><Tooltip contentStyle={tooltipStyle} /></PieChart></ResponsiveContainer><span className="pie-center"><strong>128</strong><small>documents</small></span></div><div className="type-legend">{typeData.map((item) => <div key={item.name}><i style={{ backgroundColor: item.color }} /><span>{item.name}</span><strong>{item.value}%</strong></div>)}</div></div></section>
    </div>
  </div>
}