import { useEffect, useState } from 'react'
import { BRAND } from '../../lib/constants'
import { setMetaDescription, setTitle } from '../../lib/seo'
import Section from '../components/Section'

export default function CareGuidePage() {
  const [page, setPage] = useState(null)
  const [open, setOpen] = useState({})

  useEffect(() => {
    let alive = true
    fetch('/api/pages/care-guide')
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
    const title = typeof page?.title === 'string' && page.title.trim() ? page.title.trim() : 'Bird Care Guide'
    const meta = typeof page?.metaDescription === 'string' && page.metaDescription.trim() ? page.metaDescription.trim() : ''
    setTitle(`${BRAND.name} — ${title}`)
    if (meta) setMetaDescription(meta)
  }, [page])

  const title = typeof page?.title === 'string' ? page.title : ''
  const subtitle = typeof page?.subtitle === 'string' ? page.subtitle : ''
  const items = Array.isArray(page?.items) ? page.items : []
  const heroUrl = typeof page?.heroMedia?.url === 'string' ? page.heroMedia.url.trim() : ''
  const heroType = page?.heroMedia?.type === 'video' || page?.heroMedia?.type === 'image' ? page.heroMedia.type : ''

  return (
    <div>
      {heroUrl && heroType && (
        <section className="relative min-h-[100svh] overflow-hidden">
          <div className="absolute inset-0">
            {heroType === 'video' ? (
              <video
                className="h-full w-full object-cover object-center"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label="Care guide hero video"
              >
                <source src={`${heroUrl}#t=0.1`} type="video/mp4" />
              </video>
            ) : (
              <img src={heroUrl} alt="Care guide hero" className="h-full w-full object-cover object-center" />
            )}
          </div>
        </section>
      )}
      <Section title={title || 'Bird Care Guide'} subtitle={subtitle || ''}>
        <div className="grid gap-6 md:grid-cols-3">
          {items.map((it, sectionIdx) => (
            <div key={`${it?.title || 'section'}-${sectionIdx}`} className="glass rounded-3xl p-6 shadow-glass">
              <div className="text-sm font-black text-slate-900 dark:text-slate-100">{it.title}</div>
              <ul className="mt-4 grid gap-2 text-sm text-slate-600 dark:text-slate-300">
                {(
                  Array.isArray(it?.entries) && it.entries.length
                    ? it.entries
                    : Array.isArray(it?.points)
                      ? it.points.map((p) =>
                          typeof p === 'string'
                            ? { label: p, detail: '' }
                            : {
                                label: p?.label || p?.point || p?.title || '',
                                detail: p?.detail || p?.details || '',
                              },
                        )
                      : []
                ).map((e, entryIdx) => {
                  const label = String(e?.label || '').trim()
                  const detail = String(e?.detail || '').trim()
                  if (!label) return null
                  const key = `${sectionIdx}:${entryIdx}`
                  const isOpen = Boolean(open[key])
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => setOpen((prev) => ({ ...prev, [key]: !prev[key] }))}
                        className="w-full rounded-2xl bg-slate-200/70 px-3 py-2 text-left text-slate-700 ring-1 ring-slate-300/70 transition hover:bg-sky-100/80 hover:text-slate-900 hover:ring-sky-200/80 active:bg-sky-100/90 dark:bg-white/10 dark:text-slate-200 dark:ring-white/10 dark:hover:bg-sky-500/15 dark:hover:text-white dark:hover:ring-sky-400/30 dark:active:bg-sky-500/20"
                        aria-expanded={isOpen}
                      >
                        {label}
                      </button>
                      {isOpen && detail && (
                        <div className="mt-2 rounded-2xl bg-slate-200/40 px-3 py-2 text-xs font-semibold leading-relaxed text-slate-700 ring-1 ring-slate-300/50 dark:bg-white/5 dark:text-slate-200 dark:ring-white/10">
                          {detail}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}
