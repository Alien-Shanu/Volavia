import { useEffect, useState } from 'react'
import { BRAND, WHATSAPP } from '../../lib/constants'
import { setMetaDescription, setTitle } from '../../lib/seo'
import { buildWhatsAppLink } from '../../lib/whatsapp'
import Section from '../components/Section'

export default function ContactPage() {
  const [page, setPage] = useState(null)

  useEffect(() => {
    let alive = true
    fetch('/api/pages/contact')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive) return
        setPage(data)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const title = typeof page?.title === 'string' && page.title.trim() ? page.title.trim() : 'Contact'
    const meta = typeof page?.metaDescription === 'string' && page.metaDescription.trim() ? page.metaDescription.trim() : ''
    setTitle(`${BRAND.name} — ${title}`)
    if (meta) setMetaDescription(meta)
  }, [page])

  const title = typeof page?.title === 'string' ? page.title : ''
  const subtitle = typeof page?.subtitle === 'string' ? page.subtitle : ''
  const cards = Array.isArray(page?.cards) ? page.cards : []

  return (
    <div>
      <Section title={title || 'Contact'} subtitle={subtitle || ''}>
        <div className="grid gap-6 md:grid-cols-2">
          {cards.map((c, idx) => {
            const actionType = c?.actionType === 'whatsapp' || c?.actionType === 'url' ? c.actionType : 'none'
            const phoneE164 = String(c?.phoneE164 || '').trim() || WHATSAPP.phoneE164
            const message = String(c?.message || '').trim()
            const url = String(c?.url || '').trim()
            const href =
              actionType === 'whatsapp'
                ? buildWhatsAppLink({ phoneE164, url, message })
                : actionType === 'url'
                  ? url
                  : ''

            return (
              <div key={`${c?.title || 'contact'}-${idx}`} className="glass rounded-3xl p-7 shadow-glass">
                <div className="text-sm font-black text-slate-900 dark:text-slate-100">{c?.title}</div>
                {c?.body && <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{c.body}</p>}
                {href && (
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-leaf-500 px-4 py-3 text-sm font-black tracking-wide text-white transition hover:bg-leaf-600 md:w-auto"
                  >
                    {c?.actionLabel || 'Open'}
                  </a>
                )}
              </div>
            )
          })}
        </div>
      </Section>
    </div>
  )
}
