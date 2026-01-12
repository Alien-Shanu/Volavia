import { motion } from 'framer-motion'

export default function Button({
  as: Comp = 'button',
  className = '',
  variant = 'primary',
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold tracking-wide transition focus:outline-none focus:ring-2 focus:ring-sky-400/60 active:scale-[0.99]'

  const styles =
    variant === 'ghost'
      ? 'bg-white/0 text-slate-900 hover:bg-white/30 dark:text-slate-100 dark:hover:bg-white/10'
      : variant === 'soft'
        ? 'bg-sky-500/15 text-slate-900 hover:bg-sky-500/20 dark:text-slate-100'
        : 'bg-sky-500 text-white hover:bg-sky-600 shadow-[0_16px_40px_rgba(20,167,255,0.28)]'

  return (
    <motion.div whileHover={{ y: -1 }} whileTap={{ y: 0 }}>
      <Comp className={`${base} ${styles} ${className}`} {...props} />
    </motion.div>
  )
}

