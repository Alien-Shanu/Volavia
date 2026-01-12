import { WHATSAPP } from './constants'

export function buildWhatsAppMessage(birdName) {
  const name = birdName?.trim() ? birdName.trim() : 'a bird'
  return `${WHATSAPP.defaultMessagePrefix} ${name} ${WHATSAPP.defaultMessageSuffix}`
}

export function buildWhatsAppLink({ phoneE164 = WHATSAPP.phoneE164, message, url }) {
  const rawUrl = String(url || '').trim()
  if (rawUrl) {
    if (!message) return rawUrl
    try {
      const u = new URL(rawUrl)
      const host = u.hostname.toLowerCase()
      if (host === 'wa.me') {
        u.searchParams.set('text', message)
        return u.toString()
      }
      if (host.endsWith('whatsapp.com') && u.pathname === '/send') {
        u.searchParams.set('text', message)
        return u.toString()
      }
      return rawUrl
    } catch {
      return rawUrl
    }
  }

  const encodedMessage = encodeURIComponent(message || '')
  return `https://wa.me/${phoneE164}?text=${encodedMessage}`
}

let contactWhatsAppCache = null
let contactPhonePromise = null

export function clearContactWhatsAppCache() {
  contactWhatsAppCache = null
  contactPhonePromise = null
}

export async function fetchContactWhatsAppConfig({ force = false } = {}) {
  if (force) clearContactWhatsAppCache()
  if (contactWhatsAppCache) return contactWhatsAppCache
  if (contactPhonePromise) return contactPhonePromise

  contactPhonePromise = fetch('/api/pages/contact')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      const cards = Array.isArray(data?.cards) ? data.cards : []
      const match = cards.find((c) => c?.actionType === 'whatsapp' && (String(c?.phoneE164 || '').trim() || String(c?.url || '').trim()))
      const phoneE164 = String(match?.phoneE164 || '').trim() || WHATSAPP.phoneE164
      const url = String(match?.url || '').trim()
      contactWhatsAppCache = { phoneE164, url }
      return contactWhatsAppCache
    })
    .catch(() => {
      contactWhatsAppCache = { phoneE164: WHATSAPP.phoneE164, url: '' }
      return contactWhatsAppCache
    })
    .finally(() => {
      contactPhonePromise = null
    })

  return contactPhonePromise
}
