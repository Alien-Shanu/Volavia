import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { WHATSAPP } from '../../lib/constants'
import { buildWhatsAppLink, fetchContactWhatsAppConfig } from '../../lib/whatsapp'

export default function WhatsAppFloat() {
  const [cfg, setCfg] = useState({ phoneE164: WHATSAPP.phoneE164, url: '' })

  useEffect(() => {
    let alive = true
    fetchContactWhatsAppConfig()
      .then((next) => {
        if (!alive) return
        const phoneE164 = String(next?.phoneE164 || '').trim()
        const url = String(next?.url || '').trim()
        if (phoneE164 || url) setCfg({ phoneE164: phoneE164 || WHATSAPP.phoneE164, url })
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  const link = buildWhatsAppLink({ phoneE164: cfg.phoneE164, url: cfg.url })

  return (
    <motion.a
      href={link}
      target="_blank"
      rel="noreferrer"
      className="fixed bottom-[calc(env(safe-area-inset-bottom)+1rem)] right-[calc(env(safe-area-inset-right)+1rem)] z-50 grid h-12 w-12 place-items-center text-[#25D366] sm:h-14 sm:w-14"
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.98 }}
      aria-label="WhatsApp"
    >
      <i aria-hidden="true" className="fa-brands fa-whatsapp text-[34px] leading-none sm:text-[40px]" />
    </motion.a>
  )
}
