import axios from 'axios'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { API } from '../lib/constants'
import { loadFavorites, saveFavorites } from '../lib/storage'
import seedBirdImg1 from '../assets/gallery/img/bird-1f307cf2-1f1c-4d8f-81da-11f7026b3f50.gif'
import seedBirdImg2 from '../assets/gallery/img/bird-c1ce369a-7b9e-476d-8478-2a227624ffd8.jpg'
import seedBirdImg3 from '../assets/gallery/img/bird-dae5c80e-881c-4e70-9117-d2b42f8ad5b4.jpg'
import seedBirdImg4 from '../assets/gallery/img/bird-e707c06d-83c0-40f5-8e9b-48df2e31702b.jpg'

const BirdsContext = createContext(null)

const seedBirds = [
  {
    id: 'seed-parrot-1',
    name: 'Emerald Parrot',
    type: 'Parrot',
    ageMonths: 10,
    careLevel: 'Medium',
    foodType: 'Seeds + Fruits',
    imageUrl: seedBirdImg1,
    images: [seedBirdImg1],
    personality: 'Playful, talkative, bonds deeply with one person.',
    soldOut: false,
  },
  {
    id: 'seed-lovebird-1',
    name: 'Rose Lovebird',
    type: 'Lovebird',
    ageMonths: 7,
    careLevel: 'Easy',
    foodType: 'Pellets + Greens',
    imageUrl: seedBirdImg2,
    images: [seedBirdImg2],
    personality: 'Gentle, affectionate, loves companionship.',
    soldOut: false,
  },
  {
    id: 'seed-cockatiel-1',
    name: 'Sunset Cockatiel',
    type: 'Cockatiel',
    ageMonths: 14,
    careLevel: 'Easy',
    foodType: 'Pellets + Millet',
    imageUrl: seedBirdImg3,
    images: [seedBirdImg3],
    personality: 'Calm, whistly, perfect for first-time adopters.',
    soldOut: false,
  },
  {
    id: 'seed-parrot-2',
    name: 'Skywing Macaw',
    type: 'Parrot',
    ageMonths: 22,
    careLevel: 'Hard',
    foodType: 'Fruits + Nuts + Pellets',
    imageUrl: seedBirdImg4,
    images: [seedBirdImg4],
    personality: 'Intelligent, needs space, very social and loud.',
    soldOut: false,
  },
]

function normalizeBird(raw) {
  const idRaw = raw?._id ?? raw?.id ?? ''
  const id =
    typeof idRaw === 'string'
      ? idRaw
      : typeof idRaw === 'number'
        ? String(idRaw)
        : typeof idRaw === 'object' && idRaw && typeof idRaw.$oid === 'string'
          ? idRaw.$oid
          : String(idRaw || '')

  const ringedLegsRaw = raw?.ringedLegs
  const ringedLegsParsed = Number(ringedLegsRaw)
  const ringedLegs =
    Number.isFinite(ringedLegsParsed) && ringedLegsParsed >= 0
      ? Math.max(0, Math.min(2, Math.round(ringedLegsParsed)))
      : (() => {
          const s = String(ringedLegsRaw || '').toLowerCase()
          if (s.includes('2')) return 2
          if (s.includes('1')) return 1
          return 0
        })()

  const breedingPairRaw = raw?.breedingPair
  const breedingPair =
    breedingPairRaw === true || breedingPairRaw === false
      ? breedingPairRaw
      : breedingPairRaw === 1 || String(breedingPairRaw || '').toLowerCase() === 'true'

  const rawAmount = Number(raw?.amount)
  const amount = Number.isFinite(rawAmount) && rawAmount > 0 ? Math.round(rawAmount) : 0

  const imagesRaw = Array.isArray(raw?.images)
    ? raw.images
    : Array.isArray(raw?.imageUrls)
      ? raw.imageUrls
      : raw?.imageUrl
        ? [raw.imageUrl]
        : []
  const images = imagesRaw.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 5)
  const primaryImage = images[0] || (typeof raw?.imageUrl === 'string' ? raw.imageUrl.trim() : '')

  return {
    id,
    name: raw.name,
    type: raw.type,
    ageMonths: raw.ageMonths,
    careLevel: raw.careLevel,
    amount,
    foodType: raw.foodType,
    feedSchedule: raw.feedSchedule,
    feedNotes: raw.feedNotes,
    description: raw.description,
    gender: raw.gender,
    location: raw.location,
    mapUrl: typeof raw?.mapUrl === 'string' ? raw.mapUrl.trim() : '',
    handTamed: raw.handTamed,
    vaccinated: raw.vaccinated,
    dnaStatus: typeof raw?.dnaStatus === 'string' ? raw.dnaStatus.trim() : '',
    ringedLegs,
    breedingPair,
    personality: raw.personality,
    soldOut: Boolean(raw.soldOut),
    thumbnailUrl: typeof raw?.thumbnailUrl === 'string' ? raw.thumbnailUrl.trim() : '',
    videoUrl: typeof raw?.videoUrl === 'string' ? raw.videoUrl.trim() : '',
    images,
    imageUrl: primaryImage,
    favoriteCount: Number(raw?.favoriteCount) || 0,
  }
}

export function BirdsProvider({ children }) {
  const [birds, setBirds] = useState([])
  const [loading, setLoading] = useState(true)
  const [favorites, setFavorites] = useState(() => {
    const raw = loadFavorites()
    const list = Array.isArray(raw) ? raw : []
    return list
      .map((x) => {
        if (typeof x === 'string') return x
        if (typeof x === 'number') return String(x)
        if (typeof x === 'object' && x && typeof x.$oid === 'string') return x.$oid
        return ''
      })
      .filter(Boolean)
  })
  const [error, setError] = useState('')
  const favoritesRef = useRef(favorites)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await axios.get(`${API.base}/birds`)
      const list = Array.isArray(res.data) ? res.data : res.data?.items
      const normalized = (list || []).map(normalizeBird).filter((b) => b.id && b.name)
      setBirds(normalized.length ? normalized : seedBirds)
    } catch {
      setBirds(seedBirds)
      setError('offline')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    saveFavorites(favorites)
  }, [favorites])

  useEffect(() => {
    favoritesRef.current = favorites
  }, [favorites])

  const toggleFavorite = useCallback((birdId) => {
    const id = typeof birdId === 'string' ? birdId : String(birdId || '')
    if (!id) return

    const prevFavs = Array.isArray(favoritesRef.current) ? favoritesRef.current : []
    const has = prevFavs.includes(id)
    const nextFavs = has ? prevFavs.filter((x) => x !== id) : [...prevFavs, id]
    favoritesRef.current = nextFavs

    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

    setBirds((currentBirds) =>
      currentBirds.map((b) => {
        if (b.id !== id) return b
        const count = Number(b.favoriteCount) || 0
        return { ...b, favoriteCount: has ? Math.max(0, count - 1) : count + 1 }
      }),
    )

    axios
      .post(`${API.base}/birds/${id}/favorite`, { increment: !has })
      .then((res) => {
        const serverCount = Number(res?.data?.favoriteCount)
        if (!Number.isFinite(serverCount)) return
        setBirds((currentBirds) =>
          currentBirds.map((b) => (b.id === id ? { ...b, favoriteCount: serverCount } : b)),
        )
      })
      .catch(() => {})
  }, [])

  const value = useMemo(
    () => ({
      birds,
      loading,
      error,
      refresh,
      favorites,
      toggleFavorite,
    }),
    [birds, loading, error, refresh, favorites, toggleFavorite],
  )

  return <BirdsContext.Provider value={value}>{children}</BirdsContext.Provider>
}

export function useBirds() {
  const ctx = useContext(BirdsContext)
  if (!ctx) throw new Error('useBirds must be used within BirdsProvider')
  return ctx
}
