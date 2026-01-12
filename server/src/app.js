import cors from 'cors'
import express from 'express'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createAdminRouter } from './routes/admin.js'
import { createBirdsRouter } from './routes/birds.js'
import { createInquiriesRouter } from './routes/inquiries.js'
import { createUploadsRouter } from './routes/uploads.js'
import { config } from './config.js'
import { getSqliteDb } from './db.js'
import { requireAdmin, requireStaff } from './middleware/auth.js'
import { memory } from './memory/store.js'
import { AdoptionInquiry } from './models/AdoptionInquiry.js'

function safeJsonParse(value) {
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

function normalizeMetaPhone(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  const digits = raw.replace(/\D/g, '').slice(0, 15)
  return digits ? `+${digits}` : ''
}

function parseInquiryTokenFromText(value) {
  const text = String(value || '')
  const m = text.match(/EB-INQ:([a-z0-9-]+)/i)
  return m ? m[1] : ''
}

async function attachCustomerPhoneByInquiryToken({ dbMode, inquiryToken, customerPhone }) {
  const token = String(inquiryToken || '').trim()
  const phone = String(customerPhone || '').trim()
  if (!token || !phone) return false

  if (dbMode === 'mongo') {
    const out = await AdoptionInquiry.findOneAndUpdate(
      { inquiryToken: token },
      { $set: { customerPhone: phone } },
      { new: true },
    )
    return Boolean(out)
  }

  if (dbMode === 'sqlite') {
    const db = getSqliteDb()
    const rows = db.prepare('SELECT id, data FROM inquiries ORDER BY createdAt DESC LIMIT 500').all()
    for (const r of rows) {
      const parsed = safeJsonParse(r?.data || '')
      const foundToken =
        String(parsed?.inquiryToken || '').trim() || parseInquiryTokenFromText(String(parsed?.message || ''))
      if (!foundToken || foundToken !== token) continue
      const next = { ...(parsed && typeof parsed === 'object' ? parsed : {}), inquiryToken: foundToken, customerPhone: phone }
      db.prepare('UPDATE inquiries SET data = ? WHERE id = ?').run(JSON.stringify(next), r.id)
      return true
    }
    return false
  }

  const items = Array.isArray(memory.inquiries) ? memory.inquiries : []
  for (const it of items) {
    const foundToken =
      String(it?.inquiryToken || '').trim() || parseInquiryTokenFromText(String(it?.message || ''))
    if (!foundToken || foundToken !== token) continue
    it.inquiryToken = foundToken
    it.customerPhone = phone
    return true
  }
  return false
}

const HERO_EXTS = ['.mp4', '.gif', '.jpeg', '.jpg', '.png', '.webp']
const LOGIN_EXTS = ['.mp4']

function mediaTypeFromUrl(url) {
  const u = typeof url === 'string' ? url.trim() : ''
  if (!u) return ''
  if (/\.mp4(\?|#|$)/i.test(u)) return 'video'
  if (/\.(jpg|jpeg|png|webp|gif)(\?|#|$)/i.test(u)) return 'image'
  return ''
}

function normalizeHeroMedia(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {}
  const url = typeof obj.url === 'string' ? obj.url.trim() : ''
  const type = mediaTypeFromUrl(url)
  if (!type || !url) return { type: '', url: '' }
  return { type, url }
}

function normalizeLoginMedia(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {}
  const url = typeof obj.url === 'string' ? obj.url.trim() : ''
  if (!url) return { type: '', url: '' }
  if (mediaTypeFromUrl(url) !== 'video') return { type: '', url: '' }
  return { type: 'video', url }
}

function cleanText(value, maxLen) {
  const v = typeof value === 'string' ? value.trim() : ''
  if (!v) return ''
  return v.length > maxLen ? v.slice(0, maxLen) : v
}

function cleanStringList(value, { maxItems, maxLen }) {
  const arr = Array.isArray(value) ? value : []
  const out = []
  for (const raw of arr) {
    const v = cleanText(raw, maxLen)
    if (!v) continue
    out.push(v)
    if (out.length >= maxItems) break
  }
  return out
}

function defaultPageContent(slug) {
  if (slug === 'care-guide') {
    return {
      slug,
      title: 'Bird Care Guide',
      subtitle: 'Simple, calm, and practical. The goal is a safe, loving home — not perfection.',
      metaDescription: 'Bird care guide: feeding, cage setup, and health signals.',
      items: [
        {
          title: 'Feeding (Daily)',
          entries: [
            {
              label: 'Pellets as the base',
              detail: 'Use a quality pellet as the main diet, and adjust portions based on your bird’s size and appetite.',
            },
            {
              label: 'Fresh greens 3–5x/week',
              detail: 'Offer safe leafy greens and veggies regularly, and wash them well before serving.',
            },
            {
              label: 'Fruits in small portions',
              detail: 'Treat fruit like a snack: small portions, not daily sugar-heavy meals.',
            },
            {
              label: 'Clean water always',
              detail: 'Change drinking water daily, and clean bowls to avoid bacteria buildup.',
            },
          ],
        },
        {
          title: 'Cage Setup',
          entries: [
            {
              label: 'Natural perches (varied width)',
              detail: 'Use multiple perch sizes and textures to support healthy feet and reduce pressure sores.',
            },
            {
              label: 'Foraging toys',
              detail: 'Encourage natural behavior by hiding treats and using toys that make them “work” for food.',
            },
            {
              label: 'Quiet sleep corner',
              detail: 'Provide a calm, dim sleeping spot and a consistent routine for better behavior and health.',
            },
            {
              label: 'Safe sunlight + airflow',
              detail: 'Aim for gentle morning light and fresh air, while avoiding harsh heat and strong drafts.',
            },
          ],
        },
        {
          title: 'Health Signals',
          entries: [
            {
              label: 'Low appetite or puffed posture',
              detail: 'If your bird suddenly eats less or stays puffed up for long, monitor closely and seek help early.',
            },
            {
              label: 'Tail bobbing when breathing',
              detail: 'Noticeable tail movement with each breath can indicate breathing difficulty and needs urgent attention.',
            },
            {
              label: 'Watery droppings',
              detail: 'Occasional changes can happen, but persistent watery droppings may signal stress or illness.',
            },
            {
              label: 'Silent, withdrawn behavior',
              detail: 'Birds hide illness; unusual quietness or isolation is a common early warning sign.',
            },
          ],
        },
      ],
    }
  }

  if (slug === 'about') {
    return {
      slug,
      title: 'About Volavia Birds',
      subtitle: 'A premium adoption-first brand built around trust, nature, and long-term care.',
      metaDescription: 'About Volavia Birds — emotional adoption and premium care guidance.',
      cards: [
        {
          title: 'Our promise',
          body:
            'Every bird deserves a home that understands its needs. Our approach is simple: match thoughtfully, educate clearly, and keep the journey human.',
        },
        {
          title: 'Why WhatsApp',
          body:
            'Adoption is emotional and personal. WhatsApp keeps it direct, warm, and fast — so your first conversation feels like support, not a checkout flow.',
        },
      ],
    }
  }

  if (slug === 'contact') {
    return {
      slug,
      title: 'Contact',
      subtitle: 'We keep it simple: WhatsApp-first support for adoption and care questions.',
      metaDescription: 'Contact Volavia Birds on WhatsApp for adoption inquiries.',
      cards: [
        {
          title: 'WhatsApp',
          body:
            'Tap below to start a chat. We’ll guide you with matching, setup tips, and after-adoption support.',
          actionType: 'whatsapp',
          actionLabel: 'Chat on WhatsApp',
          phoneE164: '',
          message: 'Hi Volavia Birds 🦜 I would like to know about bird adoption.',
          url: '',
        },
      ],
    }
  }

  return null
}

function setManagedAssetHeaders(res, filePath) {
  const base = path.basename(String(filePath || '')).toLowerCase()
  if (base.startsWith('hero.') || base.startsWith('login.') || base.startsWith('care.')) {
    res.setHeader('Cache-Control', 'no-store')
    return
  }
  res.setHeader('Cache-Control', 'public, max-age=0')
}

function normalizePageContent(slug, raw) {
  const base = defaultPageContent(slug)
  if (!base) return null
  const obj = raw && typeof raw === 'object' ? raw : {}

  if (slug === 'care-guide') {
    const itemsRaw = Array.isArray(obj.items) ? obj.items : []
    const items = []
    for (const it of itemsRaw) {
      const title = cleanText(it?.title, 80)
      const entriesRaw = Array.isArray(it?.entries) ? it.entries : []
      const pointsRaw = Array.isArray(it?.points) ? it.points : []
      const entries = []

      for (const rawEntry of entriesRaw.length ? entriesRaw : pointsRaw) {
        if (typeof rawEntry === 'string') {
          const label = cleanText(rawEntry, 120)
          if (!label) continue
          entries.push({ label, detail: '' })
        } else {
          const label = cleanText(rawEntry?.label || rawEntry?.title, 120)
          const detail = cleanText(rawEntry?.detail, 900)
          if (!label) continue
          entries.push({ label, detail })
        }
        if (entries.length >= 24) break
      }
      if (!title) continue
      items.push({ title, entries })
      if (items.length >= 12) break
    }

    const rawHero = obj?.heroMedia
    const rawHeroUrl =
      typeof rawHero === 'string'
        ? rawHero.trim()
        : typeof rawHero?.url === 'string'
          ? rawHero.url.trim()
          : ''
    const inferredType = /\.mp4(\?|#|$)/i.test(rawHeroUrl)
      ? 'video'
      : /\.(jpg|jpeg|png|webp)(\?|#|$)/i.test(rawHeroUrl)
        ? 'image'
        : ''
    const givenType = rawHero?.type === 'video' || rawHero?.type === 'image' ? rawHero.type : ''
    const heroType = givenType || inferredType
    const heroUrl = heroType ? rawHeroUrl : ''

    return {
      slug,
      title: cleanText(obj.title, 80) || base.title,
      subtitle: cleanText(obj.subtitle, 220) || base.subtitle,
      metaDescription: cleanText(obj.metaDescription, 220) || base.metaDescription,
      heroMedia: heroUrl ? { type: heroType, url: heroUrl } : { type: '', url: '' },
      items: items.length ? items : base.items,
    }
  }

  if (slug === 'about') {
    const cardsRaw = Array.isArray(obj.cards) ? obj.cards : []
    const cards = []
    for (const c of cardsRaw) {
      const title = cleanText(c?.title, 80)
      const body = cleanText(c?.body, 800)
      if (!title && !body) continue
      cards.push({ title: title || 'Card', body })
      if (cards.length >= 12) break
    }
    return {
      slug,
      title: cleanText(obj.title, 80) || base.title,
      subtitle: cleanText(obj.subtitle, 220) || base.subtitle,
      metaDescription: cleanText(obj.metaDescription, 220) || base.metaDescription,
      cards: cards.length ? cards : base.cards,
    }
  }

  if (slug === 'contact') {
    const cardsRaw = Array.isArray(obj.cards) ? obj.cards : []
    const cards = []
    for (const c of cardsRaw) {
      const title = cleanText(c?.title, 80)
      const body = cleanText(c?.body, 800)
      const actionType = c?.actionType === 'whatsapp' || c?.actionType === 'url' || c?.actionType === 'none' ? c.actionType : 'none'
      const actionLabel = cleanText(c?.actionLabel, 40)
      const phoneE164 = cleanText(c?.phoneE164, 20).replace(/[^\d]/g, '')
      const message = cleanText(c?.message, 400)
      const url = cleanText(c?.url, 500)
      if (!title && !body) continue
      cards.push({
        title: title || 'Contact',
        body,
        actionType,
        actionLabel,
        phoneE164,
        message,
        url,
      })
      if (cards.length >= 12) break
    }

    return {
      slug,
      title: cleanText(obj.title, 80) || base.title,
      subtitle: cleanText(obj.subtitle, 220) || base.subtitle,
      metaDescription: cleanText(obj.metaDescription, 220) || base.metaDescription,
      cards: cards.length ? cards : base.cards,
    }
  }

  return base
}

export function createApp({ dbMode }) {
  const app = express()

  app.disable('x-powered-by')
  app.use(
    cors({
      origin: config.corsOrigin || true,
      credentials: true,
    }),
  )
  app.use(express.json({ limit: '100mb' }))
  app.use(express.urlencoded({ extended: true, limit: '100mb' }))

  const __filename = fileURLToPath(import.meta.url)
  const __dirname = path.dirname(__filename)
  const uploadsDir = path.join(__dirname, '..', 'uploads')
  app.use('/uploads', express.static(uploadsDir))
  const galleryDir = path.join(__dirname, '..', '..', 'react', 'src', 'assets', 'gallery')
  app.use('/src/assets/gallery', express.static(galleryDir, { maxAge: 0 }))
  const managedDir = path.join(__dirname, '..', '..', 'react', 'src', 'assets')
  app.use('/src/assets', express.static(managedDir, { maxAge: 0, setHeaders: setManagedAssetHeaders }))
  app.use('/managed', express.static(managedDir, { maxAge: 0, setHeaders: setManagedAssetHeaders }))

  async function findFixedAssetUrl(base) {
    const name = String(base || '').trim()
    if (!name) return null
    const exts = name === 'login' ? LOGIN_EXTS : HERO_EXTS
    for (const ext of exts) {
      const filePath = path.join(managedDir, `${name}${ext}`)
      try {
        await fs.access(filePath)
        return { url: `/src/assets/${name}${ext}`, type: ext === '.mp4' ? 'video' : 'image' }
      } catch {
        // ignore
      }
    }
    return null
  }

  app.get('/api/hero-media', async (_req, res) => {
    if (dbMode === 'sqlite') {
      const db = getSqliteDb()
      const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('heroMedia')
      const parsed = safeJsonParse(row?.value || '')
      const out = normalizeHeroMedia(parsed)
      const rawUrl = typeof parsed?.url === 'string' ? parsed.url.trim() : ''
      if (!out.url || /\/managed\/hero[-.]/i.test(rawUrl)) {
        const fixed = await findFixedAssetUrl('hero')
        if (fixed?.url) {
          const next = { type: fixed.type, url: fixed.url }
          const updatedAt = new Date().toISOString()
          db.prepare(
            'INSERT INTO settings (key, value, updatedAt) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt',
          ).run('heroMedia', JSON.stringify(next), updatedAt)
          return res.json(next)
        }
      }
      return res.json(out)
    }
    const out = normalizeHeroMedia(memory.settings?.heroMedia || null)
    const rawUrl = typeof memory.settings?.heroMedia?.url === 'string' ? memory.settings.heroMedia.url.trim() : ''
    if (!out.url || /\/managed\/hero[-.]/i.test(rawUrl)) {
      const fixed = await findFixedAssetUrl('hero')
      if (fixed?.url) {
        const next = { type: fixed.type, url: fixed.url }
        memory.settings.heroMedia = next
        return res.json(next)
      }
    }
    return res.json(out)
  })

  app.put('/api/hero-media', requireAdmin, (req, res) => {
    const next = normalizeHeroMedia(req.body || {})
    if (!next.type || !next.url) return res.status(400).json({ error: 'invalid_payload' })

    if (dbMode === 'sqlite') {
      const db = getSqliteDb()
      const updatedAt = new Date().toISOString()
      db.prepare('INSERT INTO settings (key, value, updatedAt) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt').run(
        'heroMedia',
        JSON.stringify(next),
        updatedAt,
      )
      return res.json(next)
    }

    memory.settings.heroMedia = next
    return res.json(next)
  })

  app.get('/api/login-media', async (_req, res) => {
    if (dbMode === 'sqlite') {
      const db = getSqliteDb()
      const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('loginMedia')
      const parsed = safeJsonParse(row?.value || '')
      const out = normalizeLoginMedia(parsed)
      const rawUrl = typeof parsed?.url === 'string' ? parsed.url.trim() : ''
      if (!out.url || /\/managed\/login[-.]/i.test(rawUrl)) {
        const fixed = await findFixedAssetUrl('login')
        if (fixed?.url) {
          const next = { type: fixed.type, url: fixed.url }
          const updatedAt = new Date().toISOString()
          db.prepare(
            'INSERT INTO settings (key, value, updatedAt) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt',
          ).run('loginMedia', JSON.stringify(next), updatedAt)
          return res.json(next)
        }
      }
      return res.json(out)
    }
    const out = normalizeLoginMedia(memory.settings?.loginMedia || null)
    const rawUrl = typeof memory.settings?.loginMedia?.url === 'string' ? memory.settings.loginMedia.url.trim() : ''
    if (!out.url || /\/managed\/login[-.]/i.test(rawUrl)) {
      const fixed = await findFixedAssetUrl('login')
      if (fixed?.url) {
        const next = { type: fixed.type, url: fixed.url }
        memory.settings.loginMedia = next
        return res.json(next)
      }
    }
    return res.json(out)
  })

  app.put('/api/login-media', requireAdmin, (req, res) => {
    const next = normalizeLoginMedia(req.body || {})
    if (!next.type || !next.url) return res.status(400).json({ error: 'invalid_payload' })

    if (dbMode === 'sqlite') {
      const db = getSqliteDb()
      const updatedAt = new Date().toISOString()
      db.prepare(
        'INSERT INTO settings (key, value, updatedAt) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt',
      ).run('loginMedia', JSON.stringify(next), updatedAt)
      return res.json(next)
    }

    memory.settings.loginMedia = next
    return res.json(next)
  })

  app.get('/api/pages/:slug', (req, res) => {
    const slug = String(req.params.slug || '').trim()
    const key = `page:${slug}`
    const fallback = defaultPageContent(slug)
    if (!fallback) return res.status(404).json({ error: 'not_found' })

    if (dbMode === 'sqlite') {
      const db = getSqliteDb()
      const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key)
      const parsed = safeJsonParse(row?.value || '')
      const out = normalizePageContent(slug, parsed) || fallback
      return res.json(out)
    }

    const out = normalizePageContent(slug, memory.settings?.[key] || null) || fallback
    return res.json(out)
  })

  app.put('/api/pages/:slug', requireStaff, (req, res) => {
    const slug = String(req.params.slug || '').trim()
    const key = `page:${slug}`
    const next = normalizePageContent(slug, req.body || {})
    if (!next) return res.status(404).json({ error: 'not_found' })

    if (dbMode === 'sqlite') {
      const db = getSqliteDb()
      const updatedAt = new Date().toISOString()
      db.prepare(
        'INSERT INTO settings (key, value, updatedAt) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt',
      ).run(key, JSON.stringify(next), updatedAt)
      return res.json(next)
    }

    memory.settings[key] = next
    return res.json(next)
  })

  app.get('/api/health', (_req, res) => res.json({ ok: true, dbMode }))
  app.post('/api/webviewClick', (_req, res) => res.status(204).end())
  app.get('/api/webviewClick', (_req, res) => res.status(204).end())
  app.get('/api/whatsapp/webhook', (req, res) => {
    const mode = String(req.query['hub.mode'] || '')
    const token = String(req.query['hub.verify_token'] || '')
    const challenge = String(req.query['hub.challenge'] || '')
    const expected = String(process.env.WHATSAPP_VERIFY_TOKEN || '').trim()
    if (!expected) return res.status(404).end()
    if (mode === 'subscribe' && token === expected && challenge) return res.status(200).send(challenge)
    return res.status(403).end()
  })
  app.post('/api/whatsapp/webhook', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const entries = Array.isArray(body.entry) ? body.entry : []
    const work = []
    for (const en of entries) {
      const changes = Array.isArray(en?.changes) ? en.changes : []
      for (const ch of changes) {
        const value = ch?.value && typeof ch.value === 'object' ? ch.value : {}
        const messages = Array.isArray(value?.messages) ? value.messages : []
        for (const msg of messages) {
          const from = normalizeMetaPhone(msg?.from || '')
          const text = String(msg?.text?.body || '')
          const inquiryToken = parseInquiryTokenFromText(text)
          if (!from || !inquiryToken) continue
          work.push({ inquiryToken, customerPhone: from })
        }
      }
    }

    try {
      for (const job of work) {
        await attachCustomerPhoneByInquiryToken({ dbMode, inquiryToken: job.inquiryToken, customerPhone: job.customerPhone })
      }
    } catch {
      return res.status(500).json({ ok: false })
    }

    return res.json({ ok: true })
  })
  app.use('/api/admin', createAdminRouter({ dbMode }))
  app.use('/api/birds', createBirdsRouter({ dbMode }))
  app.use('/api/uploads', createUploadsRouter())
  app.use('/api/adoption-inquiry', createInquiriesRouter({ dbMode }))

  return app
}
