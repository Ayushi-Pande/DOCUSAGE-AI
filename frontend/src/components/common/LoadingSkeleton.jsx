import { motion, useReducedMotion } from 'framer-motion'

export default function LoadingSkeleton() {
  const reduceMotion = useReducedMotion()
  const transition = reduceMotion ? { duration: 0 } : { duration: 1.2, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }
  return <div className="route-skeleton" role="status" aria-label="Loading workspace page">
    <motion.div className="skeleton-heading skeleton-shimmer" animate={reduceMotion ? { opacity: 0.65 } : { opacity: [0.45, 0.9] }} transition={transition} />
    <motion.div className="skeleton-subheading skeleton-shimmer" animate={reduceMotion ? { opacity: 0.65 } : { opacity: [0.4, 0.75] }} transition={transition} />
    <div className="skeleton-grid">{[0, 1, 2, 3].map((item) => <motion.div className="skeleton-card skeleton-shimmer" key={item} animate={reduceMotion ? { opacity: 0.65 } : { opacity: [0.42, 0.8] }} transition={{ ...transition, delay: reduceMotion ? 0 : item * 0.08 }} />)}</div>
    <motion.div className="skeleton-content skeleton-shimmer" animate={reduceMotion ? { opacity: 0.65 } : { opacity: [0.4, 0.72] }} transition={transition} />
  </div>
}