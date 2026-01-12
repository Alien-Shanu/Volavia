import express from 'express'
import { config } from '../config.js'
import { hashPassword, requireAdmin, signToken, verifyPassword } from '../middleware/auth.js'
import { memory } from '../memory/store.js'
import { User } from '../models/User.js'
import { getSqliteDb } from '../db.js'

function cleanRole(role) {
  return role === 'admin' || role === 'moderator' ? role : 'moderator'
}

function publicUser(u) {
  return {
    id: u._id || u.id,
    username: u.username,
    role: u.role,
    active: Boolean(u.active),
    createdAt: u.createdAt,
  }
}

async function ensureSeed({ dbMode }) {
  const username = String(config.adminUsername || '').trim()
  const password = String(config.adminPassword || '').trim()

  if (dbMode === 'mongo') {
    const count = await User.countDocuments()
    if (count > 0) return
    if (!username || !password) throw new Error('Missing seed credentials: ADMIN_USERNAME/ADMIN_PASSWORD')
    const { salt, hash } = hashPassword(password)
    await User.create({ username, role: 'admin', passwordSalt: salt, passwordHash: hash, active: true })
    return
  }

  if (dbMode === 'sqlite') {
    const db = getSqliteDb()
    const row = db.prepare('SELECT COUNT(1) AS c FROM users').get()
    if ((row?.c || 0) > 0) return
    if (!username || !password) throw new Error('Missing seed credentials: ADMIN_USERNAME/ADMIN_PASSWORD')
    const { salt, hash } = hashPassword(password)
    const createdAt = new Date().toISOString()
    const id = `u-${Date.now()}-${Math.random().toString(16).slice(2)}`
    db.prepare(
      'INSERT INTO users (id, username, role, passwordSalt, passwordHash, active, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run(id, username, 'admin', salt, hash, 1, createdAt)
    return
  }

  if (memory.users.length) return
  if (!username || !password) throw new Error('Missing seed credentials: ADMIN_USERNAME/ADMIN_PASSWORD')
  const { salt, hash } = hashPassword(password)
  memory.users.push({
    id: `u-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    username,
    role: 'admin',
    passwordSalt: salt,
    passwordHash: hash,
    active: true,
    createdAt: new Date().toISOString(),
  })
}

function findMemoryUserByUsername(username) {
  return memory.users.find((u) => u.username === username) || null
}

function findMemoryUserById(id) {
  return memory.users.find((u) => u.id === id) || null
}

function findSqliteUserByUsername(username) {
  const db = getSqliteDb()
  return db.prepare('SELECT * FROM users WHERE username = ?').get(username) || null
}

function findSqliteUserById(id) {
  const db = getSqliteDb()
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) || null
}

function listSqliteUsers() {
  const db = getSqliteDb()
  return db.prepare('SELECT * FROM users ORDER BY createdAt DESC').all()
}

function publicSqliteUser(u) {
  return {
    id: u.id,
    username: u.username,
    role: u.role,
    active: Boolean(u.active),
    createdAt: u.createdAt,
  }
}

export function createAdminRouter({ dbMode }) {
  const router = express.Router()

  router.post('/login', async (req, res) => {
    const { username = '', password = '' } = req.body || {}
    const u = String(username || '').trim()
    const p = String(password || '')
    if (!u || !p) return res.status(400).json({ error: 'invalid_payload' })

    await ensureSeed({ dbMode })

    if (dbMode === 'mongo') {
      const user = await User.findOne({ username: u }).lean()
      if (!user || !user.active) return res.status(401).json({ error: 'invalid_credentials' })
      const ok = verifyPassword(p, user.passwordSalt, user.passwordHash)
      if (!ok) return res.status(401).json({ error: 'invalid_credentials' })
      const token = signToken({ role: user.role, userId: String(user._id), username: user.username })
      return res.json({ token, role: user.role, username: user.username })
    }

    if (dbMode === 'sqlite') {
      const user = findSqliteUserByUsername(u)
      if (!user || !user.active) return res.status(401).json({ error: 'invalid_credentials' })
      const ok = verifyPassword(p, user.passwordSalt, user.passwordHash)
      if (!ok) return res.status(401).json({ error: 'invalid_credentials' })
      const token = signToken({ role: user.role, userId: user.id, username: user.username })
      return res.json({ token, role: user.role, username: user.username })
    }

    const user = findMemoryUserByUsername(u)
    if (!user || !user.active) return res.status(401).json({ error: 'invalid_credentials' })
    const ok = verifyPassword(p, user.passwordSalt, user.passwordHash)
    if (!ok) return res.status(401).json({ error: 'invalid_credentials' })
    const token = signToken({ role: user.role, userId: user.id, username: user.username })
    return res.json({ token, role: user.role, username: user.username })
  })

  router.get('/users', requireAdmin, async (_req, res) => {
    await ensureSeed({ dbMode })
    if (dbMode === 'mongo') {
      const items = await User.find().sort({ createdAt: -1 }).lean()
      return res.json({ items: items.map(publicUser) })
    }
    if (dbMode === 'sqlite') {
      const items = listSqliteUsers()
      return res.json({ items: items.map(publicSqliteUser) })
    }
    return res.json({ items: memory.users.map(publicUser) })
  })

  router.post('/users', requireAdmin, async (req, res) => {
    await ensureSeed({ dbMode })
    const { username = '', password = '', role = 'moderator' } = req.body || {}
    const u = String(username || '').trim()
    const p = String(password || '')
    const r = cleanRole(role)
    if (!u || !p) return res.status(400).json({ error: 'invalid_payload' })

    const { salt, hash } = hashPassword(p)

    if (dbMode === 'mongo') {
      try {
        const created = await User.create({
          username: u,
          role: r,
          passwordSalt: salt,
          passwordHash: hash,
          active: true,
        })
        return res.status(201).json(publicUser(created))
      } catch {
        return res.status(400).json({ error: 'user_exists' })
      }
    }

    if (dbMode === 'sqlite') {
      const db = getSqliteDb()
      const id = `u-${Date.now()}-${Math.random().toString(16).slice(2)}`
      const createdAt = new Date().toISOString()
      try {
        db.prepare(
          'INSERT INTO users (id, username, role, passwordSalt, passwordHash, active, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
        ).run(id, u, r, salt, hash, 1, createdAt)
      } catch {
        return res.status(400).json({ error: 'user_exists' })
      }
      return res.status(201).json(publicSqliteUser({ id, username: u, role: r, active: 1, createdAt }))
    }

    if (findMemoryUserByUsername(u)) return res.status(400).json({ error: 'user_exists' })
    const created = {
      id: `u-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      username: u,
      role: r,
      passwordSalt: salt,
      passwordHash: hash,
      active: true,
      createdAt: new Date().toISOString(),
    }
    memory.users.unshift(created)
    return res.status(201).json(publicUser(created))
  })

  router.patch('/users/:id', requireAdmin, async (req, res) => {
    await ensureSeed({ dbMode })
    const { id } = req.params
    const { username, password, role, active } = req.body || {}

    if (dbMode === 'mongo') {
      const user = await User.findById(id)
      if (!user) return res.status(404).json({ error: 'not_found' })
      if (typeof username === 'string') user.username = username.trim()
      if (typeof role === 'string') user.role = cleanRole(role)
      if (typeof active === 'boolean') user.active = active
      if (typeof password === 'string' && password) {
        const { salt, hash } = hashPassword(password)
        user.passwordSalt = salt
        user.passwordHash = hash
      }
      try {
        const saved = await user.save()
        return res.json(publicUser(saved))
      } catch {
        return res.status(400).json({ error: 'update_failed' })
      }
    }

    if (dbMode === 'sqlite') {
      const db = getSqliteDb()
      const user = findSqliteUserById(id)
      if (!user) return res.status(404).json({ error: 'not_found' })
      const next = { ...user }
      if (typeof username === 'string') next.username = username.trim()
      if (typeof role === 'string') next.role = cleanRole(role)
      if (typeof active === 'boolean') next.active = active ? 1 : 0
      if (typeof password === 'string' && password) {
        const { salt, hash } = hashPassword(password)
        next.passwordSalt = salt
        next.passwordHash = hash
      }
      try {
        db.prepare(
          'UPDATE users SET username = ?, role = ?, passwordSalt = ?, passwordHash = ?, active = ? WHERE id = ?',
        ).run(next.username, next.role, next.passwordSalt, next.passwordHash, next.active, id)
      } catch {
        return res.status(400).json({ error: 'update_failed' })
      }
      return res.json(publicSqliteUser(next))
    }

    const user = findMemoryUserById(id)
    if (!user) return res.status(404).json({ error: 'not_found' })
    if (typeof username === 'string') user.username = username.trim()
    if (typeof role === 'string') user.role = cleanRole(role)
    if (typeof active === 'boolean') user.active = active
    if (typeof password === 'string' && password) {
      const { salt, hash } = hashPassword(password)
      user.passwordSalt = salt
      user.passwordHash = hash
    }
    return res.json(publicUser(user))
  })

  router.delete('/users/:id', requireAdmin, async (req, res) => {
    await ensureSeed({ dbMode })
    const { id } = req.params

    if (dbMode === 'mongo') {
      const deleted = await User.findByIdAndDelete(id)
      if (!deleted) return res.status(404).json({ error: 'not_found' })
      return res.json({ ok: true })
    }

    if (dbMode === 'sqlite') {
      const db = getSqliteDb()
      const out = db.prepare('DELETE FROM users WHERE id = ?').run(id)
      if (!out.changes) return res.status(404).json({ error: 'not_found' })
      return res.json({ ok: true })
    }

    const before = memory.users.length
    memory.users = memory.users.filter((u) => u.id !== id)
    return res.json({ ok: memory.users.length !== before })
  })

  return router
}
