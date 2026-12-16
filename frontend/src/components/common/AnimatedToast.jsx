import { useEffect } from 'react'
import { CheckCircle2, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'

export default function AnimatedToast({ toast, onDismiss }) {
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(onDismiss, 2800)
    return () => window.clearTimeout(timer)
  }, [toast, onDismiss])

  return <AnimatePresence>{toast && <motion.div key={toast.id} className="app-toast" role="status" aria-live="polite" initial={reduceMotion ? false : { opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduceMotion ? undefined : { opacity: 0, y: -5, scale: 0.98 }} transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 360, damping: 30 }}><CheckCircle2 size={17} /><span>{toast.message}</span><button type="button" onClick={onDismiss} aria-label="Dismiss notification"><X size={15} /></button></motion.div>}</AnimatePresence>
}