import { useEffect } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'

export default function StatCard({ icon: Icon, label, value, note, tone = 'violet', index = 0 }) {
  const isNumeric = typeof value === 'number' || /^\d[\d,]*$/.test(String(value))
  const target = isNumeric ? Number(String(value).replaceAll(',', '')) : 0
  const count = useMotionValue(0)
  const spring = useSpring(count, { stiffness: 90, damping: 22 })
  const formattedCount = useTransform(spring, (current) => Math.round(current).toLocaleString())
  const reduceMotion = useReducedMotion()
  const entrance = reduceMotion ? { duration: 0 } : { duration: 0.38, delay: index * 0.065, ease: [0.22, 1, 0.36, 1] }

  useEffect(() => { count.set(target) }, [count, target])

  return <motion.article className={`stat-card ${label === 'Processing status' ? 'stat-card-status' : ''}`} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} whileHover={reduceMotion ? undefined : { y: -2 }} transition={entrance}><span className={`stat-icon tone-${tone}`}><Icon size={18} /></span><div className="stat-copy"><span>{label}</span><strong className={`${!isNumeric ? 'stat-value-text' : ''} ${label === 'Processing status' ? 'stat-status-value' : ''}`.trim()}>{isNumeric && !reduceMotion ? <motion.span>{formattedCount}</motion.span> : value}</strong><small>{note}</small></div></motion.article>
}