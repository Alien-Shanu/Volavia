import { useEffect, useMemo, useState } from 'react'
import { BRAND } from '../../lib/constants'
import { setMetaDescription, setTitle } from '../../lib/seo'
import { useBirds } from '../../state/BirdsContext'
import BirdCard from '../components/BirdCard'
import Section from '../components/Section'

function unique(values) {
  return Array.from(new Set(values.filter(Boolean)))
}

export default function BirdsPage() {
  const { birds, loading, favorites } = useBirds()
  const [query, setQuery] = useState('')
  const [type, setType] = useState('All')
  const [careLevel, setCareLevel] = useState('All')
  const [onlyFav, setOnlyFav] = useState(false)

  useEffect(() => {
    setTitle(`${BRAND.name} — Birds for Adoption`)
    setMetaDescription('Browse birds for adoption. Filter by type, care level, and favorites.')
  }, [])

  const types = useMemo(() => ['All', ...unique(birds.map((b) => b.type))], [birds])
  const careLevels = useMemo(() => ['All', ...unique(birds.map((b) => b.careLevel))], [birds])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return birds.filter((b) => {
      if (onlyFav && !favorites.includes(b.id)) return false
      if (type !== 'All' && b.type !== type) return false
      if (careLevel !== 'All' && b.careLevel !== careLevel) return false
      if (!q) return true
      return [b.name, b.type, b.foodType, b.careLevel].some((x) => String(x).toLowerCase().includes(q))
    })
  }, [birds, query, type, careLevel, onlyFav, favorites])

  return (
    <div>
      <Section
        title="Birds for Adoption"
        subtitle="No cart. No checkout. Just a loving match — and a WhatsApp chat that starts the journey."
      >
        <div className="glass rounded-3xl p-4 shadow-glass">
          <div className="grid gap-3 md:grid-cols-4">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, type, food..."
              className="w-full rounded-2xl bg-white/60 px-4 py-3 text-sm font-semibold text-slate-900 outline-none ring-1 ring-white/40 transition focus:ring-2 focus:ring-sky-400/60 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 outline-none ring-1 ring-slate-200 transition focus:ring-2 focus:ring-sky-400/60 sm:bg-white/60 sm:ring-white/40 dark:bg-slate-950 dark:text-slate-100 dark:ring-white/10 sm:dark:bg-white/10"
            >
              {types.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={careLevel}
              onChange={(e) => setCareLevel(e.target.value)}
              className="w-full rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 outline-none ring-1 ring-slate-200 transition focus:ring-2 focus:ring-sky-400/60 sm:bg-white/60 sm:ring-white/40 dark:bg-slate-950 dark:text-slate-100 dark:ring-white/10 sm:dark:bg-white/10"
            >
              {careLevels.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <label className="flex items-center justify-between gap-3 rounded-2xl bg-white/60 px-4 py-3 text-sm font-semibold text-slate-900 ring-1 ring-white/40 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10">
              <span>Favorites</span>
              <input
                type="checkbox"
                checked={onlyFav}
                onChange={(e) => setOnlyFav(e.target.checked)}
                className="h-5 w-5 accent-sunset-500"
              />
            </label>
          </div>
        </div>

        <div className="mt-8">
          {loading ? (
            <div className="glass rounded-3xl p-10 text-center text-sm font-semibold text-slate-600 shadow-glass dark:text-slate-300">
              Loading birds...
            </div>
          ) : filtered.length ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((b) => (
                <BirdCard key={b.id} bird={b} />
              ))}
            </div>
          ) : (
            <div className="glass rounded-3xl p-10 text-center text-sm font-semibold text-slate-600 shadow-glass dark:text-slate-300">
              No birds match your filter. Try widening your search.
            </div>
          )}
        </div>
      </Section>
    </div>
  )
}
