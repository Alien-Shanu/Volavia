import { useEffect, useState } from 'react'
import { BRAND } from '../../lib/constants'
import { setMetaDescription, setTitle } from '../../lib/seo'
import Section from '../components/Section'

export default function AboutPage() {
  const [page, setPage] = useState(null)

  useEffect(() => {
    let alive = true
    fetch('/api/pages/about')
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
    const title = typeof page?.title === 'string' && page.title.trim() ? page.title.trim() : 'About'
    const meta = typeof page?.metaDescription === 'string' && page.metaDescription.trim() ? page.metaDescription.trim() : ''
    setTitle(`${BRAND.name} — ${title}`)
    if (meta) setMetaDescription(meta)
  }, [page])

  const title = typeof page?.title === 'string' ? page.title : ''
  const subtitle = typeof page?.subtitle === 'string' ? page.subtitle : ''
  const cards = Array.isArray(page?.cards) ? page.cards : []

  return (
    <div>
      <Section title={title || 'About'} subtitle={subtitle || ''}>
        <div className="grid gap-6 md:grid-cols-2">
          {cards.map((c, idx) => (
            <div key={`${c?.title || 'card'}-${idx}`} className="glass rounded-3xl p-7 shadow-glass">
              <div className="text-sm font-black text-slate-900 dark:text-slate-100">{c?.title}</div>
              <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{c?.body}</p>
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}
