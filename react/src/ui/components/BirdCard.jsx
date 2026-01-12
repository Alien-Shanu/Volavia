import { motion, useMotionValue, useSpring } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import soldOutThumb from '../../assets/favicon.png'
import { playChirp } from '../../lib/sound'
import { buildWhatsAppLink, buildWhatsAppMessage, fetchContactWhatsAppConfig } from '../../lib/whatsapp'
import { useBirds } from '../../state/BirdsContext'

const CUSTOMER_PHONE_KEY = 'enikoru:customer:phone:v1'

const COUNTRY_CODE_OPTIONS = [
  { code: '91', label: 'India' },
  { code: '971', label: 'UAE' },
  { code: '966', label: 'Saudi Arabia' },
  { code: '974', label: 'Qatar' },
  { code: '965', label: 'Kuwait' },
  { code: '968', label: 'Oman' },
  { code: '973', label: 'Bahrain' },
  { code: '1', label: 'USA / Canada' },
  { code: '44', label: 'UK' },
]

function normalizeCustomerPhone(raw, countryCode = '91') {
  const input = String(raw || '').trim()
  if (!input) return ''

  if (input.startsWith('+')) {
    const digits = input.replace(/\D/g, '').slice(0, 15)
    return digits ? `+${digits}` : ''
  }

  const cc = String(countryCode || '').replace(/\D/g, '')
  if (!cc) return ''

  const digitsRaw = input.replace(/\D/g, '')
  if (!digitsRaw) return ''

  const national = digitsRaw.replace(/^0+/, '')
  if (!national) return ''

  const fullDigits = (national.startsWith(cc) ? national : `${cc}${national}`).slice(0, 15)
  return fullDigits ? `+${fullDigits}` : ''
}

function loadCustomerPhone() {
  try {
    return String(localStorage.getItem(CUSTOMER_PHONE_KEY) || '').trim()
  } catch {
    return ''
  }
}

function saveCustomerPhone(phone) {
  try {
    localStorage.setItem(CUSTOMER_PHONE_KEY, String(phone || '').trim())
  } catch {
    return
  }
}

function CustomerPhoneModal({
  open,
  countryCode,
  onCountryCodeChange,
  raw,
  onChange,
  onCancel,
  onSubmit,
}) {
  const inputRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const id = window.setTimeout(() => inputRef.current?.focus(), 0)
    return () => window.clearTimeout(id)
  }, [open])

  if (!open) return null

  const normalized = normalizeCustomerPhone(raw, countryCode)
  const canSubmit = Boolean(normalized)

  return (
    <div className="fixed inset-0 z-[10000] grid place-items-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/60"
        onClick={onCancel}
        aria-label="Close"
      />
      <div className="relative w-full max-w-md overflow-hidden rounded-[28px] bg-white/85 p-6 shadow-glass ring-1 ring-white/50 backdrop-blur-glass dark:bg-black/70 dark:ring-white/10">
        <div className="text-lg font-black text-slate-900 dark:text-slate-100">WhatsApp Number</div>
        <div className="mt-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
          Add your WhatsApp number so we can follow up about your enquiry.
        </div>

        <div className="mt-5 grid gap-3">
          <div className="grid gap-2 sm:grid-cols-[140px_1fr]">
            <select
              value={countryCode}
              onChange={(e) => onCountryCodeChange(e.target.value)}
              className="w-full rounded-2xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 ring-1 ring-slate-200 outline-none transition focus:ring-2 focus:ring-sky-400/60 dark:bg-slate-950 dark:text-slate-100 dark:ring-white/10"
              aria-label="Country code"
            >
              {COUNTRY_CODE_OPTIONS.map((it) => (
                <option key={it.code} value={it.code}>
                  {`${it.label} (+${it.code})`}
                </option>
              ))}
            </select>
            <input
              ref={inputRef}
              value={raw}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                if (!canSubmit) return
                onSubmit()
              }}
              placeholder="WhatsApp number"
              inputMode="tel"
              className="w-full rounded-2xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 ring-1 ring-slate-200 outline-none transition focus:ring-2 focus:ring-sky-400/60 dark:bg-white/5 dark:text-slate-100 dark:ring-white/10"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-2xl bg-white/60 px-4 py-3 text-sm font-black text-slate-900 ring-1 ring-white/40 transition hover:bg-white/70 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10 dark:hover:bg-white/15"
            >
              Cancel
            </button>
            {String(raw || '').trim() && (
              <button
                type="button"
                disabled={!canSubmit}
                onClick={onSubmit}
                className="rounded-2xl bg-leaf-500 px-4 py-3 text-sm font-black text-white transition hover:bg-leaf-600 disabled:opacity-50"
              >
                Request Enquiry
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function createInquiryToken() {
  return `eb-${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 6)}`
}

function FavoriteButton({ active, count = 0, onClick }) {
  const safeCount = Number.isFinite(Number(count)) ? Number(count) : 0
  return (
    <button
      type="button"
      onClick={onClick}
      className={`glass absolute right-3 top-3 flex h-10 w-10 flex-col items-center justify-center rounded-2xl text-[11px] font-black leading-none transition hover:shadow-lift ${
        active ? 'text-sunset-600' : 'text-slate-700 dark:text-slate-200'
      }`}
      aria-label={active ? 'Remove from favorites' : 'Add to favorites'}
    >
      <span className="text-[10px] leading-none">{safeCount}</span>
      <span className="mt-0.5 text-xl leading-none">{active ? '♥' : '♡'}</span>
    </button>
  )
}

function Field({ label, value, className = '' }) {
  const text = String(value || '').trim()
  if (!text) return null
  return (
    <div
      className={`min-h-[44px] rounded-2xl bg-slate-50 px-5 py-3 text-sm text-slate-800 ring-1 ring-slate-200 dark:bg-white/5 dark:text-slate-100 dark:ring-white/10 ${className}`}
    >
      <span className="font-black text-slate-900 dark:text-slate-100">{label}:</span>{' '}
      <span className="font-semibold text-slate-700 dark:text-slate-200">{text}</span>
    </div>
  )
}

function boolLabel(value) {
  if (value === true) return 'Yes'
  if (value === false) return 'No'
  return ''
}

function dnaStatusLabel(value) {
  const v = String(value || '').trim()
  if (!v) return ''
  if (v === 'Tested') return 'Available'
  if (v === 'Not Tested') return 'Not Available'
  return v
}

function handTamedLabel(value) {
  const s = String(value || '').trim()
  if (s.toLowerCase() === 'true') return 'Yes'
  if (s.toLowerCase() === 'false') return 'No'
  return s
}

function formatAgeMonths(ageMonths) {
  const raw = Number(ageMonths)
  if (!Number.isFinite(raw) || raw < 0) return ''
  
  if (raw < 1) {
    const weeks = Math.round(raw * 4.345)
    if (weeks > 0) return `${weeks} ${weeks === 1 ? 'Week' : 'Weeks'}`
    const days = Math.round(raw * 30.44)
    return `${days} ${days === 1 ? 'Day' : 'Days'}`
  }

  const months = Math.round(raw)
  const years = Math.floor(months / 12)
  const rem = months % 12
  if (years > 0 && rem > 0) {
    return `${years} ${years === 1 ? 'Year' : 'Years'} ${rem} ${rem === 1 ? 'Month' : 'Months'}`
  }
  if (years > 0) return `${years} ${years === 1 ? 'Year' : 'Years'}`
  return `${months} ${months === 1 ? 'Month' : 'Months'}`
}

function isVideoUrl(url) {
  return /\.mp4(\?|#|$)/i.test(String(url || '').trim())
}

function pickPrimaryImageUrl(thumbnailUrl, mediaUrls) {
  const thumb = String(thumbnailUrl || '').trim()
  if (thumb && !isVideoUrl(thumb)) return thumb
  const list = Array.isArray(mediaUrls) ? mediaUrls : []
  const firstImage = list.map((x) => String(x || '').trim()).filter(Boolean).find((u) => !isVideoUrl(u))
  return firstImage || ''
}

function birdShareUrl(birdId) {
  const id = String(birdId || '').trim()
  if (!id) return ''

  try {
    const u = new URL(window.location.href)
    u.pathname = '/birds'
    u.searchParams.set('bird', id)
    return u.toString()
  } catch {
    return ''
  }
}

function setBirdQueryParam(birdId) {
  const href = birdShareUrl(birdId)
  if (!href) return
  try {
    window.history.replaceState({}, '', href)
  } catch {
    return
  }
}

function clearBirdQueryParam(birdId) {
  const id = String(birdId || '').trim()
  if (!id) return

  try {
    const u = new URL(window.location.href)
    if (u.searchParams.get('bird') !== id) return
    u.searchParams.delete('bird')
    window.history.replaceState({}, '', u.toString())
  } catch {
    return
  }
}

function DetailsModal({ bird, media, onClose, phoneE164, url, requestCustomerPhone }) {
  const [idx, setIdx] = useState(0)
  const [shareCopied, setShareCopied] = useState(false)
  const showBreedingPair = String(bird?.gender || '').trim().toLowerCase() === 'pair'
  const rawAmount = Number(bird?.amount)
  const priceLabel =
    Number.isFinite(rawAmount) && rawAmount > 0
      ? `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(rawAmount)}`
      : ''
  const mapUrl = String(bird?.mapUrl || '').trim()
  const locationLabel = String(bird?.location || '').trim()
  const mapHref =
    mapUrl || (locationLabel ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationLabel)}` : '')

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const current = media[idx] || media[0] || null
  const canSlide = media.length > 1

  const adoptMessageBase = buildWhatsAppMessage(bird?.name || '')
  const enquiryMessageBase = `Hi, I’m interested in ${bird?.name || 'this bird'}. Can you share more details?`
  const adoptLink = buildWhatsAppLink({ phoneE164, url, message: adoptMessageBase })
  const enquiryLink = buildWhatsAppLink({ phoneE164, url, message: enquiryMessageBase })
  const actionCols = mapHref ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
  const shareUrl = useMemo(() => birdShareUrl(bird?.id), [bird?.id])

  const logInquiry = (message, customerPhone, inquiryToken) => {
    const payload = JSON.stringify({
      birdId: bird?.id,
      birdName: bird?.name,
      message,
      inquiryToken: String(inquiryToken || '').trim(),
      customerPhone: String(customerPhone || '').trim(),
    })
    const url = '/api/adoption-inquiry'

    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' })
      navigator.sendBeacon(url, blob)
      return
    }

    fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {})
  }

  const onShareFacebook = () => {
    if (!shareUrl) return
    const href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`
    window.open(href, '_blank', 'noopener,noreferrer')
  }

  const onShareInstagram = async () => {
    if (!shareUrl) return

    if (navigator.share) {
      try {
        await navigator.share({
          title: String(bird?.name || 'Bird'),
          text: `Check out ${bird?.name || 'this bird'}`,
          url: shareUrl,
        })
        return
      } catch (err) {
        void err
      }
    }

    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareUrl)
        setShareCopied(true)
        window.setTimeout(() => setShareCopied(false), 2500)
      } catch (err) {
        void err
      }
    }

    window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="fixed inset-0 z-[9999] bg-black/60 p-4" role="dialog" aria-modal="true">
      <button
        type="button"
        className="absolute inset-0 z-0 cursor-default"
        onClick={onClose}
        aria-label="Close"
      />
      <div className="relative z-10 mx-auto w-full max-w-5xl">
        <div className="flex max-h-[calc(100svh-2rem)] flex-col overflow-hidden rounded-[28px] bg-white shadow-glass ring-1 ring-slate-200 dark:bg-black dark:ring-white/10">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-white/10">
            <div className="min-w-0">
              <div className="truncate text-sm font-black text-slate-900 dark:text-slate-100">{bird?.name}</div>
              <div className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">{bird?.type}</div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-sunset-600 px-3 py-2 text-xs font-black text-white transition hover:bg-sunset-700"
            >
              Close
            </button>
          </div>

          <div className="modern-scrollbar grid flex-1 gap-6 overflow-y-auto p-5 lg:grid-cols-2 lg:gap-8 lg:p-6">
            <div className="mx-auto w-full max-w-[450px]">
              <div className="relative h-[clamp(220px,45svh,350px)] w-full overflow-hidden rounded-3xl bg-black/10 dark:bg-white/5">
                {current ? (
                  current.type === 'video' ? (
                    <video src={current.url} controls className="h-full w-full object-cover" />
                  ) : (
                    <img src={current.url} alt={bird?.name || 'Bird'} className="h-full w-full object-cover" />
                  )
                ) : (
                  <div className="grid h-full place-items-center text-sm font-semibold text-slate-600 dark:text-slate-300">
                    No image
                  </div>
                )}

                {bird?.soldOut && (
                  <div className="absolute right-4 top-4 rounded-2xl bg-sunset-600 px-3 py-2 text-xs font-black text-white shadow-glass">
                    Sold Out
                  </div>
                )}

                {canSlide && (
                  <>
                    <button
                      type="button"
                      onClick={() => setIdx((i) => (i - 1 + media.length) % media.length)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 rounded-2xl bg-white/40 px-3 py-2 text-xs font-black text-slate-900 shadow-glass transition hover:bg-white/50 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15"
                      aria-label="Previous image"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      onClick={() => setIdx((i) => (i + 1) % media.length)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-2xl bg-white/40 px-3 py-2 text-xs font-black text-slate-900 shadow-glass transition hover:bg-white/50 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15"
                      aria-label="Next image"
                    >
                      Next
                    </button>
                  </>
                )}
              </div>

              {media.length > 1 && (
                <div className="mt-3 rounded-3xl bg-white/40 p-2 shadow-glass ring-1 ring-white/35 dark:bg-white/5 dark:ring-white/10">
                  <div className="flex gap-2 overflow-x-auto">
                    {media.map((it, i) => (
                      <button
                        key={`${it.type}-${it.url}-${i}`}
                        type="button"
                        onClick={() => setIdx(i)}
                        className={`h-14 w-20 flex-none overflow-hidden rounded-2xl ring-2 transition ${
                          i === idx ? 'ring-sky-400/70' : 'ring-white/30 hover:ring-white/50 dark:ring-white/10'
                        }`}
                        aria-label={`Media ${i + 1}`}
                      >
                        {it.type === 'video' ? (
                          <div className="grid h-full w-full place-items-center bg-black/60 text-[11px] font-black text-white">
                            VIDEO
                          </div>
                        ) : (
                          <img src={it.url} alt="" className="h-full w-full object-cover" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {priceLabel && (
                <div className="mt-3">
                  <div className="-rotate-[0.6deg] rounded-[26px] bg-gradient-to-r from-leaf-500/25 via-sky-500/20 to-sunset-500/25 p-[1px] shadow-glass">
                    <div className="rotate-[0.6deg] rounded-[25px] bg-white/75 px-5 py-4 ring-1 ring-white/40 backdrop-blur-glass dark:bg-white/10 dark:ring-white/10">
                      <div className="flex items-center justify-between gap-4">
                        <div className="inline-flex items-center gap-2">
                          <span className="rounded-2xl bg-slate-900/5 px-3 py-1 text-[11px] font-black tracking-wide text-slate-900 dark:bg-white/10 dark:text-slate-100">
                            AMOUNT
                          </span>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-black tracking-tight text-leaf-600 dark:text-leaf-400">
                            {priceLabel}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {priceLabel && (
                <div className="mt-3 rounded-[26px] bg-white/40 p-3 shadow-glass ring-1 ring-white/35 dark:bg-white/5 dark:ring-white/10">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={onShareFacebook}
                      className="inline-flex w-full items-center justify-center rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-sky-700 active:scale-[0.99]"
                    >
                      Share Facebook
                    </button>
                    <button
                      type="button"
                      onClick={onShareInstagram}
                      className="inline-flex w-full items-center justify-center rounded-xl bg-sunset-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-sunset-600 active:scale-[0.99]"
                    >
                      Share Instagram
                    </button>
                  </div>
                  {shareCopied && (
                    <div className="mt-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      Link copied. Paste it in Instagram.
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid content-start gap-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Availability" value={bird?.soldOut ? 'Sold Out' : 'Available'} />
                <Field label="Care Level" value={bird?.careLevel} />
                <Field label="Age" value={formatAgeMonths(bird?.ageMonths)} />
                <Field label="DNA Status" value={dnaStatusLabel(bird?.dnaStatus)} />
                <Field label="Gender" value={bird?.gender} />
                <Field label="Location" value={bird?.location} />
                <Field label="Hand Tamed" value={handTamedLabel(bird?.handTamed)} />
                <Field label="Vaccinated" value={boolLabel(bird?.vaccinated)} />
                <Field
                  label="Ringed"
                  value={
                    Number(bird?.ringedLegs) > 0
                      ? Number(bird.ringedLegs) === 1
                        ? '1 Leg'
                        : '2 Legs'
                      : 'No'
                  }
                />
                {showBreedingPair ? <Field label="Breeding Pair" value={boolLabel(bird?.breedingPair)} /> : null}
                {showBreedingPair ? (
                  <Field className="col-span-2" label="Food" value={bird?.foodType} />
                ) : (
                  <Field label="Food" value={bird?.foodType} />
                )}
                <Field className="col-span-2" label="Feed Schedule" value={bird?.feedSchedule} />
                <Field className="col-span-2" label="Feed Notes" value={bird?.feedNotes} />
              </div>

              {String(bird?.personality || '').trim() && (
                <div className="rounded-[28px] bg-slate-50 px-6 py-5 text-slate-800 ring-1 ring-slate-200 dark:bg-white/5 dark:text-slate-100 dark:ring-white/10">
                  <div className="text-sm font-black text-slate-900 dark:text-slate-100">Personality</div>
                  <div className="mt-2 text-sm font-semibold leading-relaxed text-slate-700 dark:text-slate-200">
                    {bird.personality}
                  </div>
                </div>
              )}

              {String(bird?.description || '').trim() && (
                <div className="rounded-[28px] bg-slate-50 px-6 py-5 text-slate-800 ring-1 ring-slate-200 dark:bg-white/5 dark:text-slate-100 dark:ring-white/10">
                  <div className="text-sm font-black text-slate-900 dark:text-slate-100">Details</div>
                  <div className="mt-2 text-sm font-semibold leading-relaxed text-slate-700 dark:text-slate-200">
                    {bird.description}
                  </div>
                </div>
              )}

              <div className={`mt-1 grid gap-2 ${actionCols}`}>
                <a
                  href={adoptLink}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex w-full items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold text-white transition active:scale-[0.99] ${
                    bird?.soldOut ? 'bg-slate-400 cursor-not-allowed pointer-events-none' : 'bg-leaf-500 hover:bg-leaf-600'
                  }`}
                  onClick={async (e) => {
                    e.preventDefault()
                    const inquiryToken = createInquiryToken()
                    const message = `${adoptMessageBase}\nEB-INQ:${inquiryToken}`
                    const customerPhone = await requestCustomerPhone?.()
                    if (!customerPhone) return
                    logInquiry(message, customerPhone, inquiryToken)
                    const href = buildWhatsAppLink({ phoneE164, url, message })
                    window.open(href, '_blank', 'noopener,noreferrer')
                  }}
                >
                  Adopt Me
                </a>
                <a
                  href={enquiryLink}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex w-full items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold transition active:scale-[0.99] ${
                    bird?.soldOut
                      ? 'border-2 border-slate-400 bg-white/30 text-slate-700 cursor-not-allowed pointer-events-none dark:bg-white/10 dark:text-slate-200'
                      : 'border-2 border-leaf-500 bg-white text-slate-900 hover:bg-leaf-50 dark:bg-white/5 dark:text-slate-100 dark:hover:bg-white/10'
                  }`}
                  onClick={async (e) => {
                    e.preventDefault()
                    const inquiryToken = createInquiryToken()
                    const message = `${enquiryMessageBase}\nEB-INQ:${inquiryToken}`
                    const customerPhone = await requestCustomerPhone?.()
                    if (!customerPhone) return
                    logInquiry(message, customerPhone, inquiryToken)
                    const href = buildWhatsAppLink({ phoneE164, url, message })
                    window.open(href, '_blank', 'noopener,noreferrer')
                  }}
                >
                  Enquiry
                </a>
                {mapHref && (
                  <a
                    href={mapHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex w-full items-center justify-center rounded-xl border-2 border-leaf-500 bg-white px-4 py-3 text-sm font-semibold text-slate-900 transition hover:bg-leaf-50 active:scale-[0.99] dark:bg-white/5 dark:text-slate-100 dark:hover:bg-white/10"
                  >
                    Location Map
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function BirdCard({ bird }) {
  const { favorites, toggleFavorite } = useBirds()
  const isFav = favorites.includes(bird.id)

  const images = useMemo(() => {
    const candidates = []

    const thumb = String(bird?.thumbnailUrl || '').trim()
    if (thumb) candidates.push(thumb)

    const list = Array.isArray(bird?.images) ? bird.images : []
    for (const x of list) {
      const u = String(x || '').trim()
      if (u) candidates.push(u)
    }

    const main = String(bird?.imageUrl || '').trim()
    if (main) candidates.push(main)

    const video = String(bird?.videoUrl || '').trim()
    if (video) candidates.push(video)

    const out = []
    const seen = new Set()
    for (const u of candidates) {
      if (seen.has(u)) continue
      seen.add(u)
      out.push(u)
      if (out.length >= 5) break
    }

    return out
  }, [bird])

  const media = useMemo(() => {
    return images.map((u) => (isVideoUrl(u) ? { type: 'video', url: u } : { type: 'image', url: u }))
  }, [images])

  const primaryImage = pickPrimaryImageUrl(bird?.thumbnailUrl, images)
  const cardThumb = bird?.soldOut ? soldOutThumb : primaryImage

  const [open, setOpen] = useState(() => {
    const id = String(bird?.id || '').trim()
    if (!id) return false

    try {
      const u = new URL(window.location.href)
      return u.searchParams.get('bird') === id
    } catch {
      return false
    }
  })
  const [customerPhoneOpen, setCustomerPhoneOpen] = useState(false)
  const [customerPhoneRaw, setCustomerPhoneRaw] = useState('')
  const [customerPhoneCc, setCustomerPhoneCc] = useState('91')
  const customerPhoneResolveRef = useRef(null)
  const [contactWhatsApp, setContactWhatsApp] = useState({ phoneE164: '', url: '' })

  const openDetails = () => {
    setBirdQueryParam(bird?.id)
    setOpen(true)
  }

  const closeDetails = () => {
    clearBirdQueryParam(bird?.id)
    setOpen(false)
  }

  const cardRef = useRef(null)
  const rawRotateX = useMotionValue(0)
  const rawRotateY = useMotionValue(0)
  const rotateX = useSpring(rawRotateX, { stiffness: 220, damping: 22, mass: 0.7 })
  const rotateY = useSpring(rawRotateY, { stiffness: 220, damping: 22, mass: 0.7 })

  const onCardMove = (e) => {
    const el = cardRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height
    const max = 9
    rawRotateY.set((px - 0.5) * 2 * max)
    rawRotateX.set((0.5 - py) * 2 * max)
  }

  const onCardLeave = () => {
    rawRotateX.set(0)
    rawRotateY.set(0)
  }

  useEffect(() => {
    let alive = true
    fetchContactWhatsAppConfig()
      .then((cfg) => {
        if (!alive) return
        const phoneE164 = String(cfg?.phoneE164 || '').trim()
        const url = String(cfg?.url || '').trim()
        if (phoneE164 || url) setContactWhatsApp({ phoneE164, url })
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  const closeCustomerPhoneModal = (value) => {
    setCustomerPhoneOpen(false)
    const resolve = customerPhoneResolveRef.current
    customerPhoneResolveRef.current = null
    if (typeof resolve === 'function') resolve(value)
  }

  const submitCustomerPhone = () => {
    const phone = normalizeCustomerPhone(customerPhoneRaw, customerPhoneCc)
    if (!phone) return
    saveCustomerPhone(phone)
    closeCustomerPhoneModal(phone)
  }

  const requestCustomerPhone = () => {
    const existing = loadCustomerPhone()
    if (existing) return Promise.resolve(existing)
    return new Promise((resolve) => {
      customerPhoneResolveRef.current = resolve
      setCustomerPhoneCc('91')
      setCustomerPhoneRaw('')
      setCustomerPhoneOpen(true)
    })
  }

  const adoptMessageBase = buildWhatsAppMessage(bird.name)
  const adoptLink = buildWhatsAppLink({
    phoneE164: contactWhatsApp.phoneE164 || undefined,
    url: contactWhatsApp.url || undefined,
    message: adoptMessageBase,
  })

  const logInquiry = (message, customerPhone, inquiryToken) => {
    const payload = JSON.stringify({
      birdId: bird.id,
      birdName: bird.name,
      message,
      inquiryToken: String(inquiryToken || '').trim(),
      customerPhone: String(customerPhone || '').trim(),
    })
    const url = '/api/adoption-inquiry'

    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' })
      navigator.sendBeacon(url, blob)
      return
    }

    fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {})
  }

  return (
    <>
      <CustomerPhoneModal
        open={customerPhoneOpen}
        countryCode={customerPhoneCc}
        onCountryCodeChange={setCustomerPhoneCc}
        raw={customerPhoneRaw}
        onChange={setCustomerPhoneRaw}
        onCancel={() => closeCustomerPhoneModal('')}
        onSubmit={submitCustomerPhone}
      />
      {open && (
        <DetailsModal
          bird={bird}
          media={media}
          phoneE164={contactWhatsApp.phoneE164 || undefined}
          url={contactWhatsApp.url || undefined}
          onClose={closeDetails}
          requestCustomerPhone={requestCustomerPhone}
        />
      )}

      <div className="h-full rounded-[28px]" style={{ perspective: 1100 }}>
        <motion.article
          ref={cardRef}
          className="glass group flex h-full flex-col overflow-hidden rounded-[28px] shadow-glass transition hover:shadow-lift ring-1 ring-white/40 dark:ring-white/10"
          whileHover={{ y: -4 }}
          style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
          onMouseEnter={() => playChirp({ intensity: 0.35 })}
          onMouseMove={onCardMove}
          onMouseLeave={onCardLeave}
        >
          <div className="relative">
            {cardThumb ? (
              <img
                src={cardThumb}
                alt={bird?.soldOut ? `${bird.name} (Sold out)` : bird.name}
                loading="lazy"
                className={`product-card-media-float h-56 w-full transition duration-700 group-hover:scale-[1.05] ${
                  bird?.soldOut
                    ? 'bg-white/60 object-contain p-10 grayscale brightness-90 contrast-125 dark:bg-white/10'
                    : 'object-cover'
                }`}
              />
            ) : (
              <div className="grid h-56 place-items-center text-sm font-semibold text-slate-600 dark:text-slate-300">
                No image
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-black/10 to-white/0" />
            <FavoriteButton active={isFav} count={bird.favoriteCount} onClick={() => toggleFavorite(bird.id)} />

            <div className="pointer-events-none absolute bottom-3 left-3">
              {bird?.soldOut ? (
                <span className="glass inline-flex items-center gap-2 rounded-2xl px-3 py-2 text-[11px] font-black text-white shadow-glass bg-sunset-600">
                  Sold Out
                </span>
              ) : (
                <span className="glass inline-flex items-center gap-2 rounded-2xl px-3 py-2 text-[11px] font-black text-slate-900 shadow-glass dark:text-slate-100">
                  <span className="h-2 w-2 rounded-full bg-sunset-500" />
                  Adoption Ready
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-1 flex-col p-5 pb-[10px]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-black tracking-wide text-slate-900 dark:text-slate-100">{bird.name}</div>
                <div className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">{bird.type}</div>
              </div>
              <div className="rounded-2xl bg-sky-500/15 px-3 py-2 text-[11px] font-black text-slate-900 dark:text-slate-100">
                Care Level: {bird.careLevel}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
              <div className="rounded-2xl bg-white/40 px-3 py-2 dark:bg-white/10">
                Age{' '}
                <span className="ml-1 font-black text-slate-900 dark:text-slate-100">
                  {formatAgeMonths(bird.ageMonths)}
                </span>
              </div>
              <div className="rounded-2xl bg-white/40 px-3 py-2 dark:bg-white/10">
                Food <span className="ml-1 font-black text-slate-900 dark:text-slate-100">{bird.foodType}</span>
              </div>
            </div>

            {bird.personality && (
              <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">{bird.personality}</p>
            )}

            <div className="mt-auto grid gap-2 pt-5 sm:grid-cols-2">
              <button
                type="button"
                onClick={openDetails}
                className="inline-flex w-full items-center justify-center rounded-xl border-2 border-leaf-500 bg-white/50 px-4 py-3 text-sm font-black text-slate-900 transition hover:border-leaf-600 hover:bg-white/60 active:scale-[0.99] dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15"
              >
                Details
              </button>
              <a
                href={adoptLink}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex w-full items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-[0_18px_55px_rgba(16,185,129,0.25)] transition active:scale-[0.99] ${
                  bird?.soldOut ? 'bg-slate-400 cursor-not-allowed pointer-events-none' : 'bg-leaf-500 hover:bg-leaf-600'
                }`}
                onMouseEnter={() => playChirp({ intensity: 0.25 })}
                onClick={async (e) => {
                  e.preventDefault()
                  const inquiryToken = createInquiryToken()
                  const message = `${adoptMessageBase}\nEB-INQ:${inquiryToken}`
                  const customerPhone = await requestCustomerPhone()
                  if (!customerPhone) return
                  logInquiry(message, customerPhone, inquiryToken)
                  const href = buildWhatsAppLink({
                    phoneE164: contactWhatsApp.phoneE164 || undefined,
                    url: contactWhatsApp.url || undefined,
                    message,
                  })
                  window.open(href, '_blank', 'noopener,noreferrer')
                }}
              >
                Adopt Me
              </a>
            </div>
          </div>
        </motion.article>
      </div>
    </>
  )
}
