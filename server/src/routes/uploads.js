import express from 'express'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'
import multer from 'multer'
import { requireStaff } from '../middleware/auth.js'

function getGalleryBaseDir() {
  const __filename = fileURLToPath(import.meta.url)
  const __dirname = path.dirname(__filename)
  const root = path.join(__dirname, '..', '..', '..')
  return path.join(root, 'react', 'src', 'assets', 'gallery')
}

function getAssetsBaseDir() {
  const __filename = fileURLToPath(import.meta.url)
  const __dirname = path.dirname(__filename)
  const root = path.join(__dirname, '..', '..', '..')
  return path.join(root, 'react', 'src', 'assets')
}

function pickGalleryFolder(originalName, mime) {
  const ext = path.extname(originalName || '').toLowerCase()
  if (mime === 'video/mp4' || ext === '.mp4') return 'vdo'
  if (mime === 'image/gif' || ext === '.gif') return 'gif'
  return 'img'
}

function safeExt(originalName) {
  const ext = path.extname(originalName || '').toLowerCase()
  if (['.jpg', '.jpeg', '.png', '.webp', '.gif', '.mp4'].includes(ext)) return ext
  return '.jpg'
}

const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.gif', '.webp']
const VIDEO_EXTS = ['.mp4']

const BUCKETS = {
  hero: { fixed: 'hero', exts: ['.mp4', '.gif', '.jpeg', '.jpg', '.png', '.webp'], dir: 'assets', urlPrefix: '/src/assets' },
  login: { fixed: 'login', exts: ['.mp4'], dir: 'assets', urlPrefix: '/src/assets' },
  care: { fixed: 'care', exts: ['.mp4', '.jpg', '.png', '.webp'], dir: 'assets', urlPrefix: '/src/assets' },
  'bird-image': { prefix: 'bird-', exts: ['.jpeg', '.jpg', '.png', '.gif', '.webp'], dir: 'gallery-img', urlPrefix: '/src/assets/gallery/img' },
  'bird-video': { prefix: 'birdvdo-', exts: ['.mp4'], dir: 'gallery-vdo', urlPrefix: '/src/assets/gallery/vdo' },
}

function normalizeBucketExt(bucket, ext) {
  const b = String(bucket || '').trim().toLowerCase()
  const e = String(ext || '').toLowerCase()
  if (b === 'care' && e === '.jpeg') return '.jpg'
  return e
}

function readBucket(req) {
  const raw = String(req?.query?.bucket || '').trim().toLowerCase()
  return raw && Object.hasOwn(BUCKETS, raw) ? raw : ''
}

const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    try {
      const bucket = readBucket(req)
      const cfg = bucket ? BUCKETS[bucket] : null
      const dir = cfg
        ? cfg.dir === 'assets'
          ? getAssetsBaseDir()
          : cfg.dir === 'gallery-vdo'
            ? path.join(getGalleryBaseDir(), 'vdo')
            : path.join(getGalleryBaseDir(), 'img')
        : path.join(getGalleryBaseDir(), pickGalleryFolder(file.originalname, file.mimetype))
      await fs.mkdir(dir, { recursive: true })
      cb(null, dir)
    } catch (e) {
      cb(e)
    }
  },
  filename: (req, file, cb) => {
    const id = crypto.randomUUID()
    const bucket = readBucket(req)
    if (!bucket) {
      cb(null, `${id}${safeExt(file.originalname)}`)
      return
    }
    const cfg = BUCKETS[bucket]
    const ext = normalizeBucketExt(bucket, path.extname(file.originalname || ''))
    const safe = cfg.exts.includes(ext) ? ext : cfg.exts[0]
    if (cfg.fixed) {
      cb(null, `${cfg.fixed}${safe}`)
      return
    }
    cb(null, `${cfg.prefix}${id}${safe}`)
  },
})

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const bucket = readBucket(req)
    const ext = normalizeBucketExt(bucket, path.extname(file.originalname || ''))
    if (!bucket) {
      const isImage = IMAGE_EXTS.includes(ext) && (file.mimetype.startsWith('image/') || file.mimetype === 'application/octet-stream')
      const isVideo = VIDEO_EXTS.includes(ext) && (file.mimetype === 'video/mp4' || file.mimetype === 'application/octet-stream')
      const ok = isImage || isVideo
      cb(ok ? null : new Error('invalid_file_type'), ok)
      return
    }
    const cfg = BUCKETS[bucket]
    const extOk = cfg.exts.includes(ext)
    const mimeOk =
      ext === '.mp4'
        ? file.mimetype.startsWith('video/') || file.mimetype === 'application/octet-stream'
        : file.mimetype.startsWith('image/') || file.mimetype === 'application/octet-stream'
    const ok = extOk && mimeOk
    if (!ok) {
      console.error(`Upload rejected: bucket=${bucket} filename=${file.originalname} mime=${file.mimetype} ext=${ext}`)
    }
    cb(ok ? null : new Error('invalid_file_type'), ok)
  },
})

export function createUploadsRouter() {
  const router = express.Router()

  router.post('/', requireStaff, (req, res, next) => {
    upload.array('files', 5)(req, res, (err) => {
      if (err) {
        console.error('Upload middleware error:', err)
        return res.status(400).json({ error: err.message || 'upload_failed' })
      }
      next()
    })
  }, (req, res) => {
    const bucket = readBucket(req)
    const files = Array.isArray(req.files) ? req.files : []
    const items = files.map((f) => ({
      filename: f.filename,
      url: bucket
        ? `${BUCKETS[bucket].urlPrefix}/${f.filename}`
        : `/gallery/${pickGalleryFolder(f.originalname, f.mimetype)}/${f.filename}`,
      size: f.size,
      mime: f.mimetype,
    }))
    res.status(201).json({ items })
  })

  return router
}
