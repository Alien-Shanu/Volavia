import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import crypto from 'node:crypto'

const runtimeSecret = config.jwtSecret || `dev-${process.pid}-${Math.random().toString(16).slice(2)}`

export function signToken({ role, userId, username }) {
  return jwt.sign({ role, sub: userId || '', username: username || '' }, runtimeSecret, { expiresIn: '7d' })
}

export function hashPassword(password) {
  const pwd = String(password || '')
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(pwd, salt, 64).toString('hex')
  return { salt, hash }
}

export function verifyPassword(password, salt, hash) {
  const pwd = String(password || '')
  const s = String(salt || '')
  const h = String(hash || '')
  if (!s || !h) return false
  const derived = crypto.scryptSync(pwd, s, 64)
  const expected = Buffer.from(h, 'hex')
  if (expected.length !== derived.length) return false
  return crypto.timingSafeEqual(expected, derived)
}

function readBearerToken(req) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  return token
}

export function requireStaff(req, res, next) {
  const token = readBearerToken(req)
  if (!token) return res.status(401).json({ error: 'unauthorized' })

  try {
    const decoded = jwt.verify(token, runtimeSecret)
    const role = decoded?.role || ''
    if (role !== 'admin' && role !== 'moderator') return res.status(403).json({ error: 'forbidden' })
    req.user = decoded
    next()
  } catch {
    res.status(401).json({ error: 'unauthorized' })
  }
}

export function requireAdmin(req, res, next) {
  const token = readBearerToken(req)
  if (!token) return res.status(401).json({ error: 'unauthorized' })

  try {
    const decoded = jwt.verify(token, runtimeSecret)
    if (decoded?.role !== 'admin') return res.status(403).json({ error: 'forbidden' })
    req.user = decoded
    next()
  } catch {
    res.status(401).json({ error: 'unauthorized' })
  }
}
