import express from 'express'
import { requireStaff } from '../middleware/auth.js'
import { AdoptionInquiry } from '../models/AdoptionInquiry.js'
import { memory } from '../memory/store.js'
import { getEnquiryDb, getSqliteDb } from '../db.js'

function normalizeCustomerPhone(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  const stripped = raw.replace(/[^\d+]/g, '')
  if (stripped.startsWith('+')) {
    const digits = stripped.slice(1).replace(/\D/g, '').slice(0, 15)
    return digits ? `+${digits}` : ''
  }
  const digits = stripped.replace(/\D/g, '').slice(0, 15)
  return digits
}

function normalizeInquiryStatus(value) {
  const raw = String(value || '').trim().toLowerCase()
  if (raw === 'done') return 'done'
  if (raw === 'rejected') return 'rejected'
  return 'pending'
}

export function createInquiriesRouter({ dbMode }) {
  const router = express.Router()

  function enrichFromEnquiryDb(row) {
    const parsed = JSON.parse(row.data)
    return {
      ...parsed,
      id: parsed?.id || row.id,
      status: normalizeInquiryStatus(parsed?.status || row.status),
      createdAt: parsed?.createdAt || row.createdAt,
      updatedAt: parsed?.updatedAt || row.updatedAt,
    }
  }

  router.post('/', async (req, res) => {
    const {
      birdId = '',
      birdName = '',
      message = '',
      inquiryToken = '',
      customerPhone = '',
      status = 'pending',
    } = req.body || {}
    const entry = {
      birdId,
      birdName,
      message,
      inquiryToken: String(inquiryToken || '').trim(),
      customerPhone: normalizeCustomerPhone(customerPhone),
      userAgent: req.get('user-agent') || '',
      referrer: req.get('referer') || '',
    }

    const id = `inq-${Date.now()}-${Math.random().toString(16).slice(2)}`
    const createdAt = new Date().toISOString()
    const nextStatus = normalizeInquiryStatus(status)
    const created = { ...entry, id, status: nextStatus, createdAt, updatedAt: createdAt }
    try {
      const edb = getEnquiryDb()
      edb.prepare(
        'INSERT INTO inquiries (id, data, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)',
      ).run(id, JSON.stringify(created), nextStatus, createdAt, createdAt)
    } catch {
      // ignore
    }

    if (dbMode === 'mongo') {
      try {
        await AdoptionInquiry.create({ ...entry, id, status: nextStatus, createdAt, updatedAt: createdAt })
      } catch {
        // ignore
      }
      return res.status(201).json(created)
    }
    if (dbMode === 'sqlite') {
      const db = getSqliteDb()
      db.prepare('INSERT INTO inquiries (id, data, createdAt) VALUES (?, ?, ?)').run(
        id,
        JSON.stringify(created),
        createdAt,
      )
      return res.status(201).json(created)
    }

    memory.inquiries.unshift(created)
    return res.status(201).json(created)
  })

  router.get('/', requireStaff, async (_req, res) => {
    try {
      const edb = getEnquiryDb()
      const rows = edb
        .prepare('SELECT id, data, status, createdAt, updatedAt FROM inquiries ORDER BY createdAt DESC')
        .all()
      if (rows.length) return res.json(rows.map(enrichFromEnquiryDb))
    } catch {
      // ignore
    }
    if (dbMode === 'mongo') {
      const items = await AdoptionInquiry.find().sort({ createdAt: -1 }).lean()
      return res.json(items)
    }
    if (dbMode === 'sqlite') {
      const db = getSqliteDb()
      const rows = db.prepare('SELECT data FROM inquiries ORDER BY createdAt DESC').all()
      const items = rows.map((r) => JSON.parse(r.data))
      return res.json(items)
    }
    return res.json(memory.inquiries)
  })

  router.patch('/:id/status', requireStaff, async (req, res) => {
    const { id } = req.params
    const raw = String(req.body?.status || '').trim()
    const nextStatus = normalizeInquiryStatus(raw)
    const now = new Date().toISOString()

    let updated = null

    try {
      const edb = getEnquiryDb()
      const row = edb.prepare('SELECT id, data, status, createdAt, updatedAt FROM inquiries WHERE id = ?').get(id)
      if (row) {
        const parsed = JSON.parse(row.data)
        const next = { ...(parsed && typeof parsed === 'object' ? parsed : {}), status: nextStatus, updatedAt: now }
        edb.prepare('UPDATE inquiries SET data = ?, status = ?, updatedAt = ? WHERE id = ?').run(
          JSON.stringify(next),
          nextStatus,
          now,
          id,
        )
        updated = enrichFromEnquiryDb({ ...row, data: JSON.stringify(next), status: nextStatus, updatedAt: now })
      }
    } catch {
      // ignore
    }

    if (dbMode === 'mongo') {
      try {
        const out = await AdoptionInquiry.findOneAndUpdate(
          { $or: [{ _id: id }, { id }] },
          { $set: { status: nextStatus, updatedAt: now } },
          { new: true },
        ).lean()
        if (out) updated = out
      } catch {
        // ignore
      }
    } else if (dbMode === 'sqlite') {
      try {
        const db = getSqliteDb()
        const rows = db.prepare('SELECT id, data FROM inquiries WHERE id = ?').all(id)
        for (const r of rows) {
          const parsed = JSON.parse(r.data)
          const next = { ...(parsed && typeof parsed === 'object' ? parsed : {}), status: nextStatus, updatedAt: now }
          db.prepare('UPDATE inquiries SET data = ? WHERE id = ?').run(JSON.stringify(next), r.id)
          if (!updated) updated = next
        }
      } catch {
        // ignore
      }
    } else {
      const it = memory.inquiries.find((x) => (x?._id || x?.id) === id)
      if (it) {
        it.status = nextStatus
        it.updatedAt = now
        if (!updated) updated = it
      }
    }

    if (!updated) return res.status(404).json({ error: 'not_found' })
    return res.json(updated)
  })

  return router
}
