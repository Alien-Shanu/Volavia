import { useEffect, useMemo, useState } from 'react'
import { setMetaDescription, setTitle } from '../../lib/seo'
import { BRAND } from '../../lib/constants'
import { loadAdminPortalOpen, loadAdminToken } from '../../lib/storage'
import { useBirds } from '../../state/BirdsContext'
import BirdCard from '../components/BirdCard'
import Hero from '../components/Hero'
import Section from '../components/Section'
import AdminDashboardPage from './admin/AdminDashboardPage'
import AdminLoginPage from './admin/AdminLoginPage'

export default function HomePage() {
  const { birds } = useBirds()
  const [page, setPage] = useState(1)
  const adminPortal = loadAdminPortalOpen()
  const adminToken = adminPortal ? loadAdminToken() : ''

  useEffect(() => {
    if (adminPortal) return
    setTitle(`${BRAND.name} — Premium Bird Adoption`)
    setMetaDescription('Premium bird adoption & care. Adopt Love. Care Life. Fly Together.')
  }, [adminPortal])

  useEffect(() => {
    const id = setTimeout(() => {
      setPage(1)
    }, 0)
    return () => clearTimeout(id)
  }, [birds])

  const pageSize = 15
  const totalPages = Math.max(1, Math.ceil(birds.length / pageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const visible = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return birds.slice(start, start + pageSize)
  }, [birds, safePage])

  const showCareGuide = false

  if (adminPortal) {
    return adminToken ? <AdminDashboardPage /> : <AdminLoginPage />
  }

  return (
    <div>
      <Hero />

      <Section
        title="Birds that feel alive"
        subtitle="Bird-shaped adoption cards, micro-interactions, and a WhatsApp-first adoption flow."
      >
        <div className="grid gap-6 md:grid-cols-3">
          {visible.map((b) => (
            <BirdCard key={b.id} bird={b} />
          ))}
        </div>

        {birds.length > pageSize && (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-xl bg-white/40 px-4 py-2 text-xs font-black text-slate-900 transition hover:bg-white/50 disabled:opacity-50 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15"
            >
              Prev
            </button>
            <div className="rounded-xl bg-white/40 px-4 py-2 text-xs font-black text-slate-700 dark:bg-white/10 dark:text-slate-200">
              Page {safePage} / {totalPages}
            </div>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-xl bg-white/40 px-4 py-2 text-xs font-black text-slate-900 transition hover:bg-white/50 disabled:opacity-50 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15"
            >
              Next
            </button>
          </div>
        )}
      </Section>

      {showCareGuide && (
        <Section
          title="Care guide that builds trust"
          subtitle="Feeding, cage setup, and health signals — written for real humans, not manuals."
          className="pt-0"
        >
          <div className="grid gap-6 md:grid-cols-3">
            <div className="glass rounded-3xl p-6 shadow-glass">
              <div className="text-sm font-black text-slate-900 dark:text-slate-100">Feeding</div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Balance pellets with fresh greens and fruit. Keep clean water always. Avoid avocado,
                chocolate, caffeine.
              </p>
            </div>
            <div className="glass rounded-3xl p-6 shadow-glass">
              <div className="text-sm font-black text-slate-900 dark:text-slate-100">Cage</div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Bigger is kinder. Add natural perches, foraging toys, and safe sunlight. Clean little,
                often.
              </p>
            </div>
            <div className="glass rounded-3xl p-6 shadow-glass">
              <div className="text-sm font-black text-slate-900 dark:text-slate-100">Health</div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Watch appetite, droppings, posture, and breathing. Early action is love. Vet checkups
                matter.
              </p>
            </div>
          </div>
        </Section>
      )}
    </div>
  )
}
