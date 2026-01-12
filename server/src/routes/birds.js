import express from 'express'
import { Bird } from '../models/Bird.js'
import { memory } from '../memory/store.js'
import { requireStaff } from '../middleware/auth.js'
import { getFavDb, getSqliteDb } from '../db.js'

function normalizeImages(raw) {
  const list = Array.isArray(raw) ? raw : []
  return list
    .map((x) => (typeof x === 'string' ? x.trim() : ''))
    .filter(Boolean)
    .slice(0, 5)
}

function isVideoUrl(url) {
  return /\.mp4(\?|#|$)/i.test(String(url || '').trim())
}

function pickPrimaryImageUrl({ thumbnailUrl, images, imageUrl }) {
  const thumb = String(thumbnailUrl || '').trim()
  if (thumb && !isVideoUrl(thumb)) return thumb
  const list = Array.isArray(images) ? images : []
  const firstImage = list.find((u) => !isVideoUrl(u))
  if (firstImage) return firstImage
  const fallback = String(imageUrl || '').trim()
  if (fallback && !isVideoUrl(fallback)) return fallback
  return ''
}

function normalizeRingedLegs(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.max(0, Math.min(2, Math.round(n)))
}

function normalizeBirdPayload(raw) {
  const payload = raw && typeof raw === 'object' ? raw : {}
  const images = normalizeImages(payload.images)
  const imageUrl = typeof payload.imageUrl === 'string' ? payload.imageUrl.trim() : ''
  const thumbnailUrl = typeof payload.thumbnailUrl === 'string' ? payload.thumbnailUrl.trim() : ''
  const videoUrl = typeof payload.videoUrl === 'string' ? payload.videoUrl.trim() : ''
  const mapUrl = typeof payload.mapUrl === 'string' ? payload.mapUrl.trim() : ''
  const rawAmount = Number(payload.amount)
  const amount = Number.isFinite(rawAmount) && rawAmount > 0 ? Math.round(rawAmount) : 0

  const primaryImage = pickPrimaryImageUrl({ thumbnailUrl, images, imageUrl })
  const soldOut = Boolean(payload.soldOut)

  return {
    name: typeof payload.name === 'string' ? payload.name.trim() : '',
    type: typeof payload.type === 'string' ? payload.type.trim() : '',
    ageMonths: Number.isFinite(Number(payload.ageMonths)) ? Number(payload.ageMonths) : 0,
    careLevel: typeof payload.careLevel === 'string' ? payload.careLevel.trim() : '',
    amount,
    foodType: typeof payload.foodType === 'string' ? payload.foodType.trim() : '',
    feedNotes: typeof payload.feedNotes === 'string' ? payload.feedNotes.trim() : '',
    feedSchedule: typeof payload.feedSchedule === 'string' ? payload.feedSchedule.trim() : '',
    personality: typeof payload.personality === 'string' ? payload.personality.trim() : '',
    description: typeof payload.description === 'string' ? payload.description.trim() : '',
    gender: typeof payload.gender === 'string' ? payload.gender.trim() : '',
    location: typeof payload.location === 'string' ? payload.location.trim() : '',
    mapUrl,
    handTamed: typeof payload.handTamed === 'string' ? payload.handTamed.trim() : 'Wild',
    vaccinated: Boolean(payload.vaccinated),
    soldOut,
    dnaStatus: typeof payload.dnaStatus === 'string' ? payload.dnaStatus.trim() : '',
    ringedLegs: normalizeRingedLegs(payload.ringedLegs),
    breedingPair: Boolean(payload.breedingPair),
    thumbnailUrl: primaryImage ? thumbnailUrl || primaryImage : '',
    images,
    videoUrl,
    imageUrl: primaryImage,
  }
}

function normalizeBirdPatchPayload(raw) {
  const payload = raw && typeof raw === 'object' ? raw : {}
  const out = {}

  if ('name' in payload) out.name = typeof payload.name === 'string' ? payload.name.trim() : ''
  if ('type' in payload) out.type = typeof payload.type === 'string' ? payload.type.trim() : ''
  if ('ageMonths' in payload) out.ageMonths = Number.isFinite(Number(payload.ageMonths)) ? Number(payload.ageMonths) : 0
  if ('careLevel' in payload) out.careLevel = typeof payload.careLevel === 'string' ? payload.careLevel.trim() : ''
  if ('amount' in payload) {
    const rawAmount = Number(payload.amount)
    out.amount = Number.isFinite(rawAmount) && rawAmount > 0 ? Math.round(rawAmount) : 0
  }
  if ('foodType' in payload) out.foodType = typeof payload.foodType === 'string' ? payload.foodType.trim() : ''
  if ('feedNotes' in payload) out.feedNotes = typeof payload.feedNotes === 'string' ? payload.feedNotes.trim() : ''
  if ('feedSchedule' in payload) out.feedSchedule = typeof payload.feedSchedule === 'string' ? payload.feedSchedule.trim() : ''
  if ('personality' in payload) out.personality = typeof payload.personality === 'string' ? payload.personality.trim() : ''
  if ('description' in payload) out.description = typeof payload.description === 'string' ? payload.description.trim() : ''
  if ('gender' in payload) out.gender = typeof payload.gender === 'string' ? payload.gender.trim() : ''
  if ('location' in payload) out.location = typeof payload.location === 'string' ? payload.location.trim() : ''
  if ('mapUrl' in payload) out.mapUrl = typeof payload.mapUrl === 'string' ? payload.mapUrl.trim() : ''
  if ('handTamed' in payload) out.handTamed = typeof payload.handTamed === 'string' ? payload.handTamed.trim() : 'Wild'
  if ('vaccinated' in payload) out.vaccinated = Boolean(payload.vaccinated)
  if ('soldOut' in payload) out.soldOut = Boolean(payload.soldOut)
  if ('dnaStatus' in payload) out.dnaStatus = typeof payload.dnaStatus === 'string' ? payload.dnaStatus.trim() : ''
  if ('ringedLegs' in payload) out.ringedLegs = normalizeRingedLegs(payload.ringedLegs)
  if ('breedingPair' in payload) out.breedingPair = Boolean(payload.breedingPair)

  if ('thumbnailUrl' in payload) out.thumbnailUrl = typeof payload.thumbnailUrl === 'string' ? payload.thumbnailUrl.trim() : ''
  if ('videoUrl' in payload) out.videoUrl = typeof payload.videoUrl === 'string' ? payload.videoUrl.trim() : ''

  const hasImages = 'images' in payload
  const hasImageUrl = 'imageUrl' in payload
  const hasThumbnailUrl = 'thumbnailUrl' in payload
  if (hasImages || hasImageUrl || hasThumbnailUrl) {
    const images = hasImages ? normalizeImages(payload.images) : []
    const imageUrl = hasImageUrl && typeof payload.imageUrl === 'string' ? payload.imageUrl.trim() : ''
    const thumbnailUrl = hasThumbnailUrl && typeof payload.thumbnailUrl === 'string' ? payload.thumbnailUrl.trim() : ''
    const primaryImage = pickPrimaryImageUrl({ thumbnailUrl, images, imageUrl })
    out.images = images
    out.thumbnailUrl = primaryImage ? thumbnailUrl || primaryImage : ''
    out.imageUrl = primaryImage
  }

  return out
}

export function createBirdsRouter({ dbMode }) {
  const router = express.Router()

  router.get('/', async (_req, res) => {
    try {
      let items = []
      if (dbMode === 'mongo') {
        items = await Bird.find().sort({ createdAt: -1 }).lean()
      } else if (dbMode === 'sqlite') {
        const db = getSqliteDb()
        const rows = db.prepare('SELECT data FROM birds ORDER BY createdAt DESC').all()
        items = rows.map((r) => JSON.parse(r.data))
      } else {
        items = memory.birds
      }

      // Attach favorite counts
      const favDb = getFavDb()
      const favCounts = favDb.prepare('SELECT birdId, count FROM favorites').all()
      const favMap = {}
      for (const row of favCounts) favMap[row.birdId] = row.count

      const withFavs = items.map((it) => {
        const id = it._id ? String(it._id) : it.id
        return { ...it, favoriteCount: favMap[id] || 0 }
      })

      return res.json(withFavs)
    } catch (err) {
      console.error('GET /api/birds error:', err)
      return res.status(500).json({ error: 'internal_server_error', details: err.message })
    }
  })

  router.post('/:id/favorite', async (req, res) => {
    const { id } = req.params
    const { increment } = req.body // true to add, false to remove
    
    try {
      const favDb = getFavDb()
      const row = favDb.prepare('SELECT count FROM favorites WHERE birdId = ?').get(id)
      let count = row ? row.count : 0
      
      if (increment) count++
      else count = Math.max(0, count - 1)

      const now = new Date().toISOString()
      favDb.prepare(`
        INSERT INTO favorites (birdId, count, updatedAt) VALUES (?, ?, ?)
        ON CONFLICT(birdId) DO UPDATE SET count = ?, updatedAt = ?
      `).run(id, count, now, count, now)

      return res.json({ id, favoriteCount: count })
    } catch (err) {
      console.error('POST /api/birds/:id/favorite error:', err)
      return res.status(500).json({ error: 'internal_server_error' })
    }
  })

  router.post('/', requireStaff, async (req, res) => {
    const payload = normalizeBirdPayload(req.body || {})
    if (!payload.name || !payload.type) return res.status(400).json({ error: 'invalid_payload' })
    if (!payload.imageUrl) return res.status(400).json({ error: 'image_required' })
    if (dbMode === 'mongo') {
      const created = await Bird.create(payload)
      return res.status(201).json(created)
    }
    if (dbMode === 'sqlite') {
      const db = getSqliteDb()
      const id = `b-${Date.now()}-${Math.random().toString(16).slice(2)}`
      const now = new Date().toISOString()
      const created = { ...payload, id, createdAt: now, updatedAt: now }
      db.prepare('INSERT INTO birds (id, data, createdAt, updatedAt) VALUES (?, ?, ?, ?)').run(
        id,
        JSON.stringify(created),
        now,
        now,
      )
      return res.status(201).json(created)
    }
    const id = `mem-${Date.now()}-${Math.random().toString(16).slice(2)}`
    const created = { ...payload, id }
    memory.birds.unshift(created)
    return res.status(201).json(created)
  })

  router.put('/:id', requireStaff, async (req, res) => {
    const { id } = req.params
    const payload = normalizeBirdPatchPayload(req.body || {})
    if (dbMode === 'mongo') {
      const updated = await Bird.findByIdAndUpdate(id, payload, { new: true })
      if (!updated) return res.status(404).json({ error: 'not_found' })
      return res.json(updated)
    }
    if (dbMode === 'sqlite') {
      const db = getSqliteDb()
      const row = db.prepare('SELECT data FROM birds WHERE id = ?').get(id)
      if (!row) return res.status(404).json({ error: 'not_found' })
      const prev = JSON.parse(row.data)
      const now = new Date().toISOString()
      const next = { ...prev, ...payload, id: prev.id || id, updatedAt: now }
      db.prepare('UPDATE birds SET data = ?, updatedAt = ? WHERE id = ?').run(JSON.stringify(next), now, id)
      return res.json(next)
    }
    const idx = memory.birds.findIndex((b) => b.id === id)
    if (idx === -1) return res.status(404).json({ error: 'not_found' })
    memory.birds[idx] = { ...memory.birds[idx], ...payload }
    return res.json(memory.birds[idx])
  })

  router.delete('/:id', requireStaff, async (req, res) => {
    const { id } = req.params
    if (dbMode === 'mongo') {
      const deleted = await Bird.findByIdAndDelete(id)
      if (!deleted) return res.status(404).json({ error: 'not_found' })
      return res.json({ ok: true })
    }
    if (dbMode === 'sqlite') {
      const db = getSqliteDb()
      const out = db.prepare('DELETE FROM birds WHERE id = ?').run(id)
      if (!out.changes) return res.status(404).json({ error: 'not_found' })
      return res.json({ ok: true })
    }
    const before = memory.birds.length
    memory.birds = memory.birds.filter((b) => b.id !== id)
    return res.json({ ok: memory.birds.length !== before })
  })

  return router
}
