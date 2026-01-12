import axios from 'axios'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { API, BRAND } from '../../../lib/constants'
import { setTitle } from '../../../lib/seo'
import { clearAdminToken, closeAdminPortal, loadAdminRole, loadAdminToken } from '../../../lib/storage'
import { clearContactWhatsAppCache } from '../../../lib/whatsapp'
import soldOutThumb from '../../../assets/favicon.png'

function authHeaders(token) {
  return { Authorization: `Bearer ${token}` }
}

function uploadErrorMessage(err) {
  const status = err?.response?.status
  const code = err?.response?.data?.error
  if (status && code) return `Failed to upload file (${status}: ${code})`
  if (status) return `Failed to upload file (${status})`
  const message = typeof err?.message === 'string' ? err.message.trim() : ''
  if (message) return `Failed to upload file (${message})`
  return 'Failed to upload file'
}

function normalizeMedia(bird) {
  const list = Array.isArray(bird?.images) ? bird.images : []
  const cleaned = list.map((x) => String(x || '').trim()).filter(Boolean)
  const legacyVideo = typeof bird?.videoUrl === 'string' ? bird.videoUrl.trim() : ''
  if (legacyVideo && !cleaned.includes(legacyVideo) && cleaned.length < 5) cleaned.push(legacyVideo)
  if (cleaned.length) return cleaned.slice(0, 5)
  const fallback = String(bird?.imageUrl || '').trim()
  return fallback ? [fallback] : []
}

function isVideoUrl(url) {
  return /\.mp4(\?|#|$)/i.test(String(url || '').trim())
}

function digitsForWhatsApp(phone) {
  const digitsRaw = String(phone || '').replace(/\D/g, '')
  if (!digitsRaw) return ''
  const digits = digitsRaw.length === 11 && digitsRaw.startsWith('0') ? digitsRaw.slice(1) : digitsRaw
  const withCc = digits.length === 10 ? `91${digits}` : digits
  return withCc.slice(0, 15)
}

function customerChatHref(phone) {
  const digits = digitsForWhatsApp(phone)
  return digits ? `https://wa.me/${digits}` : ''
}

function inquiryStatusValue(raw) {
  const v = String(raw || '').trim().toLowerCase()
  if (v === 'done') return 'done'
  if (v === 'rejected') return 'rejected'
  return 'pending'
}

function fileExt(file) {
  const name = String(file?.name || '')
  const i = name.lastIndexOf('.')
  if (i === -1) return ''
  return name.slice(i).toLowerCase()
}

function isAllowedImageUpload(file) {
  const ext = fileExt(file)
  if (!ext) return false
  if (!['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(ext)) return false
  const type = String(file?.type || '')
  return type.startsWith('image/') || type === 'application/octet-stream' || !type
}

function isAllowedVideoUpload(file) {
  const ext = fileExt(file)
  if (ext !== '.mp4') return false
  const type = String(file?.type || '')
  return type === 'video/mp4' || type.startsWith('video/') || type === 'application/octet-stream' || !type
}

function pickPrimaryImageUrl(media) {
  const list = Array.isArray(media) ? media : []
  const firstImage = list.map((x) => String(x || '').trim()).filter(Boolean).find((u) => !isVideoUrl(u))
  return firstImage || ''
}

function blankForm() {
  return {
    name: '',
    type: 'Parrot',
    ageMonths: 8,
    careLevel: 'Easy',
    amount: '',
    foodType: '',
    feedSchedule: '',
    feedNotes: '',
    personality: '',
    description: '',
    gender: 'Unknown',
    location: '',
    mapUrl: '',
    dnaStatus: 'Available',
    handTamed: 'Wild',
    vaccinated: false,
    soldOut: false,
    ringedLegs: 0,
    breedingPair: false,
    images: [],
  }
}

function blankCareGuide() {
  return { title: '', subtitle: '', metaDescription: '', heroMedia: { type: '', url: '' }, items: [] }
}

function normalizeCareGuideDraft(draft) {
  const obj = draft && typeof draft === 'object' ? draft : {}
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

  const itemsRaw = Array.isArray(obj.items) ? obj.items : []
  const items = itemsRaw.map((it) => {
    const title = typeof it?.title === 'string' ? it.title : ''
    const entriesRaw = Array.isArray(it?.entries) ? it.entries : []
    const pointsRaw = Array.isArray(it?.points) ? it.points : []
    const src = entriesRaw.length ? entriesRaw : pointsRaw
    const entries = (Array.isArray(src) ? src : [])
      .map((en) => {
        if (typeof en === 'string') return { label: en, detail: '' }
        const label = en?.label || en?.point || en?.title || ''
        const detail = en?.detail || en?.details || ''
        return { label, detail }
      })
      .filter((row) => String(row?.label || '').trim() || String(row?.detail || '').trim())
    return { title, entries }
  })
  return { ...obj, heroMedia: heroUrl ? { type: heroType, url: heroUrl } : { type: '', url: '' }, items }
}

function blankAbout() {
  return { title: '', subtitle: '', metaDescription: '', cards: [] }
}

function blankContact() {
  return { title: '', subtitle: '', metaDescription: '', cards: [] }
}

function toAgeMonths(value, unit) {
  const raw = Number(value)
  if (!Number.isFinite(raw) || raw < 0) return 0
  if (unit === 'year') return raw * 12
  if (unit === 'week') return raw / 4.345 // Average weeks in a month
  if (unit === 'day') return raw / 30.44 // Average days in a month
  return raw
}

const FIELD_BOX =
  'grid gap-1 rounded-2xl bg-slate-200/70 px-4 py-3 ring-1 ring-slate-300/70 dark:bg-white/10 dark:ring-white/10'
const FIELD_LABEL = 'text-xs font-black text-slate-700 dark:text-slate-200'
const FIELD_INPUT =
  'w-full bg-transparent text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-500/80 dark:text-slate-100 dark:placeholder:text-slate-300/60'
const FIELD_TEXTAREA = `${FIELD_INPUT} resize-none`
const FIELD_SELECT = `${FIELD_INPUT} pr-2`

function FieldBox({ label, children, className = '' }) {
  return (
    <div className={`${FIELD_BOX} ${className}`.trim()}>
      <div className={FIELD_LABEL}>{label}</div>
      {children}
    </div>
  )
}

function IconTabButton({ label, icon, active, onClick, tone = 'default' }) {
  const base =
    'group relative grid h-10 w-10 place-items-center rounded-xl transition focus:outline-none focus:ring-2 focus:ring-sky-400/60'
  const activeClass = active ? 'bg-sky-500 text-white' : ''
  const toneClass =
    tone === 'danger'
      ? 'glass text-sunset-600 shadow-glass hover:shadow-lift dark:text-sunset-400'
      : 'glass text-slate-900 shadow-glass hover:shadow-lift dark:text-slate-100'
  const className = `${base} ${active ? activeClass : toneClass}`.trim()

  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={className}>
      <i className={`${icon} text-base leading-none`} aria-hidden="true" />
      <span className="pointer-events-none absolute left-1/2 top-full z-20 mt-2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-slate-900/90 px-3 py-1.5 text-[11px] font-black text-white opacity-0 shadow-glass transition group-hover:opacity-100 group-focus-within:opacity-100 dark:bg-black/70">
        {label}
      </span>
    </button>
  )
}

export default function AdminDashboardPage() {
  const navigate = useNavigate()
  const token = loadAdminToken()
  const role = loadAdminRole()
  const isAdmin = role === 'admin'
  const typeOptions = ['Parrot', 'Lovebird', 'Cockatiel', 'Finch', 'Budgie', 'Conure', 'Macaw']
  const careOptions = ['Easy', 'Medium', 'Hard']
  const genderOptions = ['', 'Male', 'Female', 'Pair', 'Unknown']
  const handTamedOptions = [
    'Wild',
    'Semi-Tamed',
    'Fully Tamed',
    'Hand-Raised',
    'Parent-Raised',
    'Human-Friendly',
  ]
  const [birds, setBirds] = useState([])
  const [inquiries, setInquiries] = useState([])
  const [users, setUsers] = useState([])
  const [error, setError] = useState('')
  const [usersError, setUsersError] = useState('')
  const [userPrompt, setUserPrompt] = useState({
    open: false,
    kind: '',
    userId: '',
    title: '',
    label: '',
    placeholder: '',
    value: '',
    inputType: 'text',
    busy: false,
    error: '',
  })
  const [activeTab, setActiveTab] = useState('birds')
  const uiTab = !isAdmin && (activeTab === 'users' || activeTab === 'hero' || activeTab === 'login') ? 'birds' : activeTab
  const [editingId, setEditingId] = useState('')
  const [form, setForm] = useState(() => blankForm())
  const [customType, setCustomType] = useState('')
  const [ageValue, setAgeValue] = useState(() => blankForm().ageMonths)
  const [ageUnit, setAgeUnit] = useState('month')
  const [mediaLink, setMediaLink] = useState('')
  const [userForm, setUserForm] = useState({ username: '', password: '', role: 'moderator' })
  const [heroMedia, setHeroMedia] = useState({ type: '', url: '' })
  const [heroType, setHeroType] = useState('video')
  const [heroUrl, setHeroUrl] = useState('')
  const [heroBusy, setHeroBusy] = useState(false)
  const [heroLoaded, setHeroLoaded] = useState(false)
  const [heroError, setHeroError] = useState('')
  const [heroNotice, setHeroNotice] = useState('')
  const [loginMedia, setLoginMedia] = useState({ type: '', url: '' })
  const [loginUrl, setLoginUrl] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginLoaded, setLoginLoaded] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [loginNotice, setLoginNotice] = useState('')
  
  const [pages, setPages] = useState(() => ({
    'care-guide': { draft: blankCareGuide(), loaded: false, busy: false, error: '', notice: '' },
    about: { draft: blankAbout(), loaded: false, busy: false, error: '', notice: '' },
    contact: { draft: blankContact(), loaded: false, busy: false, error: '', notice: '' },
  }))

  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [uploadStatus, setUploadStatus] = useState('')
  const [birdBusy, setBirdBusy] = useState(false)

  useEffect(() => {
    setTitle(`${BRAND.name} — Admin Dashboard`)
    if (!token) navigate('/')
  }, [navigate, token])

  const closeUserPrompt = useCallback(() => {
    setUserPrompt({
      open: false,
      kind: '',
      userId: '',
      title: '',
      label: '',
      placeholder: '',
      value: '',
      inputType: 'text',
      busy: false,
      error: '',
    })
  }, [])

  const openRenamePrompt = useCallback((id, current) => {
    setUserPrompt({
      open: true,
      kind: 'username',
      userId: String(id || ''),
      title: 'Rename User',
      label: 'New username',
      placeholder: 'Username',
      value: String(current || ''),
      inputType: 'text',
      busy: false,
      error: '',
    })
  }, [])

  const openPasswordPrompt = useCallback((id) => {
    setUserPrompt({
      open: true,
      kind: 'password',
      userId: String(id || ''),
      title: 'Set Password',
      label: 'New password',
      placeholder: 'Password',
      value: '',
      inputType: 'password',
      busy: false,
      error: '',
    })
  }, [])

  useEffect(() => {
    if (!userPrompt.open) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeUserPrompt()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [userPrompt.open, closeUserPrompt])

  const loadAll = useCallback(async () => {
    setError('')
    setUsersError('')
    const tasks = [
      axios.get(`${API.base}/birds`),
      axios.get(`${API.base}/adoption-inquiry`, { headers: authHeaders(token) }),
    ]
    if (isAdmin) tasks.push(axios.get(`${API.base}/admin/users`, { headers: authHeaders(token) }))

    const [b, i, u] = await Promise.allSettled(tasks)

    const authFailed = (res) => {
      if (!res || res.status !== 'rejected') return false
      const status = res.reason?.response?.status
      return status === 401 || status === 403
    }

    if (b.status === 'fulfilled') {
      const birdList = Array.isArray(b.value?.data) ? b.value.data : b.value?.data?.items
      setBirds(birdList || [])
    } else {
      setError('Failed to load birds')
    }

    if (i.status === 'fulfilled') {
      const inquiryList = Array.isArray(i.value?.data) ? i.value.data : i.value?.data?.items
      setInquiries(inquiryList || [])
    } else {
      setInquiries([])
      if (authFailed(i)) setError('Session expired. Please login again.')
    }

    if (isAdmin) {
      if (u && u.status === 'fulfilled') {
        const items = Array.isArray(u.value?.data) ? u.value.data : u.value?.data?.items
        setUsers(items || [])
      } else {
        setUsers([])
        if (authFailed(u)) setUsersError('Session expired. Please login again.')
        else setUsersError('Failed to load users')
      }
    }
  }, [token, isAdmin])

  const updateInquiryStatus = useCallback(
    async (id, status) => {
      if (!id) return
      const nextStatus = inquiryStatusValue(status)
      setInquiries((prev) =>
        (Array.isArray(prev) ? prev : []).map((it) => {
          const key = it?._id || it?.id
          if (key !== id) return it
          return { ...it, status: nextStatus }
        }),
      )
      try {
        const res = await axios.patch(
          `${API.base}/adoption-inquiry/${id}/status`,
          { status: nextStatus },
          { headers: authHeaders(token) },
        )
        const saved = inquiryStatusValue(res?.data?.status)
        if (saved !== nextStatus) {
          setInquiries((prev) =>
            (Array.isArray(prev) ? prev : []).map((it) => {
              const key = it?._id || it?.id
              if (key !== id) return it
              return { ...it, status: saved }
            }),
          )
        }
      } catch {
        await loadAll()
      }
    },
    [token, loadAll],
  )

  useEffect(() => {
    if (!token) return
    const id = setTimeout(() => {
      loadAll()
    }, 0)
    return () => clearTimeout(id)
  }, [token, loadAll])

  const logout = () => {
    clearAdminToken()
    closeAdminPortal()
    navigate('/')
  }

  const createUser = async (e) => {
    e.preventDefault()
    setUsersError('')
    const payload = {
      username: String(userForm.username || '').trim(),
      password: String(userForm.password || ''),
      role: userForm.role,
    }
    if (!payload.username || !payload.password) return
    try {
      await axios.post(`${API.base}/admin/users`, payload, { headers: authHeaders(token) })
      setUserForm({ username: '', password: '', role: 'moderator' })
      await loadAll()
    } catch {
      setUsersError('Failed to create user')
    }
  }

  const loadPage = useCallback(async (slug) => {
    setPages((p) => ({
      ...p,
      [slug]: { ...p[slug], busy: true, error: '', notice: '' },
    }))
    try {
      const res = await axios.get(`${API.base}/pages/${slug}`)
      const next = res?.data && typeof res.data === 'object' ? res.data : null
      const normalized = slug === 'care-guide' ? normalizeCareGuideDraft(next) : next
      setPages((p) => ({
        ...p,
        [slug]: { ...p[slug], draft: normalized || p[slug].draft, loaded: true },
      }))
    } catch {
      setPages((p) => ({
        ...p,
        [slug]: { ...p[slug], loaded: true, error: 'Failed to load page content' },
      }))
    } finally {
      setPages((p) => ({
        ...p,
        [slug]: { ...p[slug], busy: false },
      }))
    }
  }, [])

  const savePage = async (slug) => {
    setPages((p) => ({
      ...p,
      [slug]: { ...p[slug], busy: true, error: '', notice: '' },
    }))
    try {
      const draft = pages?.[slug]?.draft || {}
      const res = await axios.put(`${API.base}/pages/${slug}`, draft, { headers: authHeaders(token) })
      const next = res?.data && typeof res.data === 'object' ? res.data : null
      if (slug === 'contact') clearContactWhatsAppCache()
      setPages((p) => ({
        ...p,
        [slug]: { ...p[slug], draft: next || p[slug].draft, loaded: true, notice: 'Saved' },
      }))
    } catch {
      setPages((p) => ({
        ...p,
        [slug]: { ...p[slug], error: 'Failed to save page content' },
      }))
    } finally {
      setPages((p) => ({
        ...p,
        [slug]: { ...p[slug], busy: false },
      }))
    }
  }

  useEffect(() => {
    if (!token) return
    if (uiTab !== 'care-guide' && uiTab !== 'about' && uiTab !== 'contact') return
    const slot = pages?.[uiTab]
    if (slot?.loaded) return
    loadPage(uiTab)
  }, [token, uiTab, pages, loadPage])

  const updateUser = async (id, patch) => {
    setUsersError('')
    try {
      await axios.patch(`${API.base}/admin/users/${id}`, patch, { headers: authHeaders(token) })
      await loadAll()
      return true
    } catch {
      setUsersError('Failed to update user')
      return false
    }
  }

  const deleteUser = async (id) => {
    setUsersError('')
    try {
      await axios.delete(`${API.base}/admin/users/${id}`, { headers: authHeaders(token) })
      await loadAll()
    } catch {
      setUsersError('Failed to delete user')
    }
  }

  const submitUserPrompt = async (e) => {
    e.preventDefault()
    if (userPrompt.busy) return
    const id = String(userPrompt.userId || '').trim()
    if (!id) return

    const kind = String(userPrompt.kind || '')
    if (kind !== 'username' && kind !== 'password') return

    const nextRaw = String(userPrompt.value || '')
    const next = kind === 'username' ? nextRaw.trim() : nextRaw
    if (!next) {
      setUserPrompt((p) => ({ ...p, error: kind === 'password' ? 'Password is required' : 'Username is required' }))
      return
    }

    setUserPrompt((p) => ({ ...p, busy: true, error: '' }))
    const ok = await updateUser(id, kind === 'password' ? { password: next } : { username: next })
    if (ok) closeUserPrompt()
    else setUserPrompt((p) => ({ ...p, busy: false }))
  }

  const isValidHeroMediaUrl = (type, url) => {
    const t = type === 'image' || type === 'video' ? type : ''
    const u = String(url || '').trim()
    if (!t || !u) return false
    if (t === 'video') return /\.mp4(\?|#|$)/i.test(u)
    return /\.(jpg|jpeg|png|webp|gif)(\?|#|$)/i.test(u)
  }

  const loadHeroMedia = useCallback(async () => {
    setHeroError('')
    setHeroNotice('')
    setHeroBusy(true)
    try {
      const res = await axios.get(`${API.base}/hero-media`)
      const next = res?.data && typeof res.data === 'object' ? res.data : null
      const type = next?.type === 'image' || next?.type === 'video' ? next.type : ''
      const url = typeof next?.url === 'string' ? next.url.trim() : ''
      setHeroMedia({ type, url })
      setHeroType(type || 'video')
      setHeroUrl(url || '')
      setHeroLoaded(true)
    } catch {
      setHeroError('Failed to load hero media')
    } finally {
      setHeroBusy(false)
    }
  }, [])

  const uploadHeroFiles = async (files) => {
    setHeroError('')
    setHeroNotice('')
    try {
      const list = Array.from(files || []).filter(Boolean)
      if (!list.length) return null
      const fd = new FormData()
      list.slice(0, 1).forEach((f) => fd.append('files', f))
      const res = await axios.post(`${API.base}/uploads?bucket=hero`, fd, { headers: authHeaders(token) })
      const items = Array.isArray(res?.data?.items) ? res.data.items : []
      const first = items[0] || null
      if (!first?.url) return null
      return { url: first.url, mime: first.mime || '' }
    } catch (err) {
      setHeroError(uploadErrorMessage(err))
      return null
    }
  }

  const saveHeroMedia = async (e) => {
    e.preventDefault()
    setHeroError('')
    setHeroNotice('')
    const nextType = heroType === 'image' || heroType === 'video' ? heroType : ''
    const nextUrl = String(heroUrl || '').trim()
    if (!isValidHeroMediaUrl(nextType, nextUrl)) {
      setHeroError('Invalid hero media')
      return
    }
    setHeroBusy(true)
    try {
      const res = await axios.put(
        `${API.base}/hero-media`,
        { type: nextType, url: nextUrl },
        { headers: authHeaders(token) },
      )
      const saved = res?.data && typeof res.data === 'object' ? res.data : null
      const type = saved?.type === 'image' || saved?.type === 'video' ? saved.type : nextType
      const url = typeof saved?.url === 'string' ? saved.url.trim() : nextUrl
      setHeroMedia({ type, url })
      setHeroType(type)
      setHeroUrl(url)
      setHeroLoaded(true)
      setHeroNotice('Saved')
    } catch {
      setHeroError('Failed to save hero media')
    } finally {
      setHeroBusy(false)
    }
  }

  useEffect(() => {
    if (!isAdmin) return
    if (uiTab !== 'hero') return
    if (heroLoaded) return
    loadHeroMedia()
  }, [isAdmin, uiTab, heroLoaded, loadHeroMedia])

  const loadLoginMedia = useCallback(async () => {
    setLoginError('')
    setLoginNotice('')
    setLoginBusy(true)
    try {
      const res = await axios.get(`${API.base}/login-media`)
      const next = res?.data && typeof res.data === 'object' ? res.data : null
      const url = typeof next?.url === 'string' ? next.url.trim() : ''
      const type = url ? 'video' : ''
      setLoginMedia({ type, url })
      setLoginUrl(url || '')
      setLoginLoaded(true)
    } catch {
      setLoginError('Failed to load login media')
    } finally {
      setLoginBusy(false)
    }
  }, [])

  const uploadLoginFiles = async (files) => {
    setLoginError('')
    setLoginNotice('')
    try {
      const list = Array.from(files || []).filter(Boolean)
      if (!list.length) return null
      const fd = new FormData()
      list.slice(0, 1).forEach((f) => fd.append('files', f))
      const res = await axios.post(`${API.base}/uploads?bucket=login`, fd, { headers: authHeaders(token) })
      const items = Array.isArray(res?.data?.items) ? res.data.items : []
      const first = items[0] || null
      if (!first?.url) return null
      return { url: first.url, mime: first.mime || '' }
    } catch (err) {
      setLoginError(uploadErrorMessage(err))
      return null
    }
  }

  const uploadCareGuideHeroFiles = async (files) => {
    setPages((p) => ({
      ...p,
      'care-guide': { ...p['care-guide'], error: '', notice: '' },
    }))
    try {
      const list = Array.from(files || []).filter(Boolean)
      if (!list.length) return null
      const fd = new FormData()
      list.slice(0, 1).forEach((f) => fd.append('files', f))
      const res = await axios.post(`${API.base}/uploads?bucket=care`, fd, { headers: authHeaders(token) })
      const items = Array.isArray(res?.data?.items) ? res.data.items : []
      const first = items[0] || null
      if (!first?.url) return null
      return { url: first.url, mime: first.mime || '' }
    } catch (err) {
      setPages((p) => ({
        ...p,
        'care-guide': { ...p['care-guide'], error: uploadErrorMessage(err) },
      }))
      return null
    }
  }

  const saveLoginMedia = async (e) => {
    e.preventDefault()
    setLoginError('')
    setLoginNotice('')
    const nextUrl = String(loginUrl || '').trim()
    if (!isVideoUrl(nextUrl)) {
      setLoginError('Invalid login video')
      return
    }
    setLoginBusy(true)
    try {
      const res = await axios.put(
        `${API.base}/login-media`,
        { url: nextUrl },
        { headers: authHeaders(token) },
      )
      const saved = res?.data && typeof res.data === 'object' ? res.data : null
      const url = typeof saved?.url === 'string' ? saved.url.trim() : nextUrl
      setLoginMedia({ type: url ? 'video' : '', url })
      setLoginUrl(url)
      setLoginLoaded(true)
      setLoginNotice('Saved')
    } catch {
      setLoginError('Failed to save login media')
    } finally {
      setLoginBusy(false)
    }
  }

  useEffect(() => {
    if (!isAdmin) return
    if (uiTab !== 'login') return
    if (loginLoaded) return
    loadLoginMedia()
  }, [isAdmin, uiTab, loginLoaded, loadLoginMedia])

  const startAdd = () => {
    setEditingId('')
    const next = blankForm()
    setForm(next)
    setCustomType('')
    setAgeValue(next.ageMonths)
    setAgeUnit('month')
    setMediaLink('')
  }

  const editBird = (bird) => {
    const id = bird?._id || bird?.id || ''
    const nextType = String(bird?.type || 'Parrot')
    const nextAgeMonths = Number(bird?.ageMonths) || 0
    setEditingId(id)
    setActiveTab('birds')
    setMediaLink('')
    setCustomType(typeOptions.includes(nextType) ? '' : nextType)
    
    let unit = 'month'
    let val = nextAgeMonths
    if (val > 0 && val % 12 === 0) {
      unit = 'year'
      val = val / 12
    }
    setAgeValue(val)
    setAgeUnit(unit)

    setForm({
      name: bird?.name || '',
      type: nextType,
      ageMonths: nextAgeMonths,
      careLevel: bird?.careLevel || 'Easy',
      amount: bird?.amount ?? '',
      foodType: bird?.foodType || '',
      feedSchedule: bird?.feedSchedule || '',
      feedNotes: bird?.feedNotes || '',
      personality: bird?.personality || '',
      description: bird?.description || '',
      gender: bird?.gender || 'Unknown',
      location: bird?.location || '',
      mapUrl: bird?.mapUrl ?? '',
      dnaStatus: bird?.dnaStatus || 'Available',
      handTamed: bird?.handTamed || 'Wild',
      vaccinated: Boolean(bird?.vaccinated),
      soldOut: Boolean(bird?.soldOut),
      ringedLegs: Math.max(0, Math.min(2, Number(bird?.ringedLegs) || 0)),
      breedingPair: Boolean(bird?.breedingPair),
      images: normalizeMedia(bird),
    })
  }

  const upsertBird = async (e) => {
    e.preventDefault()
    setError('')
    const draft = { editingId, form, customType, ageValue, ageUnit, mediaLink }
    const isEditing = Boolean(editingId)
    setBirdBusy(true)
    if (!isEditing) startAdd()
    try {
      const nextAgeMonths = toAgeMonths(ageValue, ageUnit)
      const images = form.images.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 5)
      const imageUrl = pickPrimaryImageUrl(images)
      const rawAmount = Number(form.amount)
      const amount = Number.isFinite(rawAmount) && rawAmount > 0 ? Math.round(rawAmount) : 0
      const mapUrl = String(form.mapUrl || '').trim()
      const payload = {
        ...form,
        ageMonths: nextAgeMonths,
        amount,
        images,
        imageUrl,
        mapUrl,
      }
      if (editingId) {
        await axios.put(`${API.base}/birds/${editingId}`, payload, { headers: authHeaders(token) })
      } else {
        await axios.post(`${API.base}/birds`, payload, { headers: authHeaders(token) })
      }
      if (isEditing) startAdd()
      await loadAll()
    } catch {
      if (!isEditing) {
        setEditingId(draft.editingId)
        setForm(draft.form)
        setCustomType(draft.customType)
        setAgeValue(draft.ageValue)
        setAgeUnit(draft.ageUnit)
        setMediaLink(draft.mediaLink)
      }
      setError(editingId ? 'Failed to update bird' : 'Failed to create bird')
    } finally {
      setBirdBusy(false)
    }
  }

  const deleteBird = async (id) => {
    setError('')
    try {
      await axios.delete(`${API.base}/birds/${id}`, { headers: authHeaders(token) })
      await loadAll()
    } catch {
      setError('Failed to delete bird')
    }
  }

  const toggleSoldOut = async (bird) => {
    const id = bird?._id || bird?.id || ''
    if (!id) return
    setError('')
    try {
      await axios.put(
        `${API.base}/birds/${id}`,
        { soldOut: !bird?.soldOut },
        { headers: authHeaders(token) },
      )
      await loadAll()
    } catch {
      setError('Failed to update status')
    }
  }

  const removeImageAt = (idx) => {
    setForm((f) => ({ ...f, images: f.images.filter((_, i) => i !== idx) }))
  }

  const addMediaLink = () => {
    const raw = String(mediaLink || '').trim()
    if (!raw) return
    const parts = raw.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean)
    if (!parts.length) return
    const okRe = /^\/src\/assets\/gallery\/(img|vdo)\/[^?#]+\.(jpg|jpeg|png|gif|webp|mp4)(\?|#|$)/i
    setForm((f) => {
      const next = [...f.images]
      parts.forEach((url) => {
        if (next.length >= 5) return
        if (!okRe.test(url)) return
        if (next.includes(url)) return
        next.push(url)
      })
      if (next.length === f.images.length) return f
      return { ...f, images: next }
    })
    setMediaLink('')
  }

  const uploadFiles = async (files, bucket) => {
    setError('')
    setUploadStatus('')
    try {
      const list = Array.from(files || []).filter(Boolean)
      if (!list.length) return []
      const q = bucket ? `?bucket=${encodeURIComponent(bucket)}` : ''
      const fd = new FormData()
      list.forEach((f) => fd.append('files', f))

      const res = await fetch(`${API.base}/uploads${q}`, {
        method: 'POST',
        headers: authHeaders(token),
        body: fd,
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        const code = typeof data?.error === 'string' ? data.error : 'upload_failed'
        throw new Error(code)
      }
      const items = Array.isArray(data?.items) ? data.items : []
      return items.map((it) => it?.url).filter(Boolean)
    } catch (err) {
      console.error('Upload failed:', err)
      setError(uploadErrorMessage(err))
      return []
    }
  }

  const uploadMedia = async (files) => {
    const list = Array.from(files || []).filter(Boolean)
    if (!list.length) return
    const allowed = Math.max(0, 5 - form.images.length)
    const clipped = list.slice(0, allowed)
    if (!clipped.length) return
    const ok = clipped.filter((f) => isAllowedImageUpload(f) || isAllowedVideoUpload(f))
    const skipped = clipped.length - ok.length
    const imagesOnly = ok.filter((f) => isAllowedImageUpload(f))
    const videosOnly = ok.filter((f) => isAllowedVideoUpload(f))
    if (!imagesOnly.length && !videosOnly.length) {
      setUploadStatus(skipped ? `${skipped} files skipped (unsupported)` : '')
      return
    }

    setUploadingMedia(true)
    setUploadStatus('')
    const [imageUrls, videoUrls] = await Promise.all([
      imagesOnly.length ? uploadFiles(imagesOnly, 'bird-image') : Promise.resolve([]),
      videosOnly.length ? uploadFiles(videosOnly, 'bird-video') : Promise.resolve([]),
    ])
    setUploadingMedia(false)

    const urls = [...imageUrls, ...videoUrls].filter(Boolean)
    if (!urls.length) return
    setForm((f) => {
      const next = [...f.images]
      urls.forEach((u) => {
        if (next.length < 5 && !next.includes(u)) next.push(u)
      })
      return { ...f, images: next }
    })
    setUploadStatus(`${urls.length} files uploaded${skipped ? ` · ${skipped} skipped` : ''}`)
  }
  const typeSelectValue = typeOptions.includes(form.type) ? form.type : '__custom__'

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="text-2xl font-black text-slate-900 dark:text-slate-100">Admin Dashboard</div>
          <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Birds, media uploads, and inquiry logs.
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <IconTabButton
            label="Birds"
            icon="fa-solid fa-dove"
            active={uiTab === 'birds'}
            onClick={() => setActiveTab('birds')}
          />
          <IconTabButton
            label="Inquiries"
            icon="fa-solid fa-headset"
            active={uiTab === 'inquiries'}
            onClick={() => setActiveTab('inquiries')}
          />
          <IconTabButton
            label="Care Guide"
            icon="fa-solid fa-hand-holding-heart"
            active={uiTab === 'care-guide'}
            onClick={() => setActiveTab('care-guide')}
          />
          <IconTabButton
            label="About"
            icon="fa-solid fa-circle-info"
            active={uiTab === 'about'}
            onClick={() => setActiveTab('about')}
          />
          <IconTabButton
            label="Contact"
            icon="fa-solid fa-id-card"
            active={uiTab === 'contact'}
            onClick={() => setActiveTab('contact')}
          />
          {isAdmin && (
            <IconTabButton
              label="Users"
              icon="fa-solid fa-user-gear"
              active={uiTab === 'users'}
              onClick={() => setActiveTab('users')}
            />
          )}
          {isAdmin && (
            <IconTabButton
              label="Hero"
              icon="fa-solid fa-house"
              active={uiTab === 'hero'}
              onClick={() => setActiveTab('hero')}
            />
          )}
          {isAdmin && (
            <IconTabButton
              label="Login"
              icon="fa-solid fa-right-to-bracket"
              active={uiTab === 'login'}
              onClick={() => setActiveTab('login')}
            />
          )}
          <IconTabButton
            label="Logout"
            icon="fa-solid fa-right-from-bracket"
            tone="danger"
            active={false}
            onClick={logout}
          />
        </div>
      </div>

      {error && <div className="mt-6 text-sm font-semibold text-sunset-600">{error}</div>}
      {uploadStatus && <div className="mt-6 text-sm font-semibold text-leaf-600">{uploadStatus}</div>}

      {uiTab === 'birds' ? (
        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="glass rounded-3xl p-6 shadow-glass">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-black text-slate-900 dark:text-slate-100">
                {editingId ? 'Edit Bird' : 'Add Bird'}
              </div>
              <button
                type="button"
                onClick={startAdd}
                className="rounded-xl bg-slate-200/70 px-3 py-2 text-xs font-black text-slate-900 ring-1 ring-slate-300/70 transition hover:bg-slate-200/80 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10 dark:hover:bg-white/15"
              >
                New
              </button>
            </div>

            <form onSubmit={upsertBird} className="mt-4">
              <fieldset disabled={birdBusy} className="grid gap-3">
              <FieldBox label="Bird Name">
                <input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Bird name"
                  className={FIELD_INPUT}
                />
              </FieldBox>

              <div className="grid gap-3 md:grid-cols-2">
                <FieldBox label="Bird Type">
                  <select
                    value={typeSelectValue}
                    onChange={(e) => {
                      const next = e.target.value
                      if (next === '__custom__') {
                        setCustomType('')
                        setForm((f) => ({ ...f, type: '' }))
                        return
                      }
                      setCustomType('')
                      setForm((f) => ({ ...f, type: next }))
                    }}
                    className={FIELD_SELECT}
                  >
                    {typeOptions.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                    <option value="__custom__">Custom</option>
                  </select>
                  {typeSelectValue === '__custom__' && (
                    <input
                      value={customType}
                      onChange={(e) => {
                        const next = e.target.value
                        setCustomType(next)
                        setForm((f) => ({ ...f, type: next }))
                      }}
                      placeholder="Custom type"
                      className={FIELD_INPUT}
                    />
                  )}
                </FieldBox>
                <FieldBox label="Care Level">
                  <select
                    value={form.careLevel}
                    onChange={(e) => setForm((f) => ({ ...f, careLevel: e.target.value }))}
                    className={FIELD_SELECT}
                  >
                    {careOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </FieldBox>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <FieldBox label="Age">
                  <div className="grid grid-cols-[1fr_0.9fr] gap-2">
                    <input
                      value={ageValue}
                      onChange={(e) => {
                        const next = Number(e.target.value) || 0
                        setAgeValue(next)
                        setForm((f) => ({ ...f, ageMonths: toAgeMonths(next, ageUnit) }))
                      }}
                      type="number"
                      min={0}
                      placeholder="Value"
                      className={FIELD_INPUT}
                    />
                    <select
                      value={ageUnit}
                      onChange={(e) => {
                        const next = e.target.value
                        setAgeUnit(next)
                        setForm((f) => ({ ...f, ageMonths: toAgeMonths(ageValue, next) }))
                      }}
                      className={FIELD_SELECT}
                    >
                      <option value="year">Year</option>
                      <option value="month">Month</option>
                      <option value="week">Week</option>
                      <option value="day">Day</option>
                    </select>
                  </div>
                </FieldBox>
                <FieldBox label="Gender">
                  <select
                    value={form.gender}
                    onChange={(e) => {
                      const nextGender = e.target.value
                      setForm((f) => ({
                        ...f,
                        gender: nextGender,
                        breedingPair: nextGender === 'Pair' ? f.breedingPair : false,
                      }))
                    }}
                    className={FIELD_SELECT}
                  >
                    {genderOptions.map((g) => (
                      <option key={g || 'empty'} value={g}>
                        {g || 'Select'}
                      </option>
                    ))}
                  </select>
                </FieldBox>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <FieldBox label="Amount (INR)">
                  <div className="relative">
                    <span className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 text-sm font-black text-slate-700 dark:text-slate-200">
                      ₹
                    </span>
                    <input
                      value={form.amount}
                      onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                      placeholder="Enter amount"
                      inputMode="numeric"
                      className={`${FIELD_INPUT} pl-5`}
                    />
                  </div>
                </FieldBox>
                <FieldBox label="Food Type">
                  <input
                    value={form.foodType}
                    onChange={(e) => setForm((f) => ({ ...f, foodType: e.target.value }))}
                    placeholder="Food type"
                    className={FIELD_INPUT}
                  />
                </FieldBox>
              </div>

              <FieldBox label="Feed Schedule">
                <input
                  value={form.feedSchedule}
                  onChange={(e) => setForm((f) => ({ ...f, feedSchedule: e.target.value }))}
                  placeholder="Feed schedule"
                  className={FIELD_INPUT}
                />
              </FieldBox>

              <FieldBox label="Feed Notes">
                <textarea
                  value={form.feedNotes}
                  onChange={(e) => setForm((f) => ({ ...f, feedNotes: e.target.value }))}
                  placeholder="Feed notes"
                  rows={2}
                  className={FIELD_TEXTAREA}
                />
              </FieldBox>

              <div className="grid gap-3 md:grid-cols-2">
                <FieldBox label="Location">
                  <input
                    value={form.location}
                    onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                    placeholder="Location"
                    className={FIELD_INPUT}
                  />
                </FieldBox>
                <FieldBox label="Sold Out">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {form.soldOut ? 'Yes' : 'No'}
                    </div>
                    <input
                      type="checkbox"
                      checked={form.soldOut}
                      onChange={(e) => setForm((f) => ({ ...f, soldOut: e.target.checked }))}
                      className="h-5 w-5 accent-sunset-500"
                    />
                  </div>
                </FieldBox>
              </div>

              <FieldBox label="Google Map URL (optional)">
                <input
                  value={form.mapUrl}
                  onChange={(e) => setForm((f) => ({ ...f, mapUrl: e.target.value }))}
                  placeholder="Google Map URL"
                  className={FIELD_INPUT}
                />
              </FieldBox>

              <FieldBox label="DNA Status">
                <select
                  value={form.dnaStatus}
                  onChange={(e) => setForm((f) => ({ ...f, dnaStatus: e.target.value }))}
                  className={FIELD_SELECT}
                >
                  <option value="">Select</option>
                  <option value="Available">Available</option>
                  <option value="Not Available">Not Available</option>
                </select>
              </FieldBox>

              <div className="grid gap-3 md:grid-cols-2">
                <FieldBox label="Hand Tamed">
                  <select
                    value={form.handTamed}
                    onChange={(e) => setForm((f) => ({ ...f, handTamed: e.target.value }))}
                    className={FIELD_SELECT}
                  >
                    {handTamedOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </FieldBox>
                <FieldBox label="Vaccinated">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {form.vaccinated ? 'Yes' : 'No'}
                    </div>
                    <input
                      type="checkbox"
                      checked={form.vaccinated}
                      onChange={(e) => setForm((f) => ({ ...f, vaccinated: e.target.checked }))}
                      className="h-5 w-5 accent-sky-500"
                    />
                  </div>
                </FieldBox>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <FieldBox label="Ringed">
                  <select
                    value={String(form.ringedLegs ?? 0)}
                    onChange={(e) => {
                      const next = Math.max(0, Math.min(2, Number(e.target.value) || 0))
                      setForm((f) => ({ ...f, ringedLegs: next }))
                    }}
                    className={FIELD_SELECT}
                  >
                    <option value="0">No</option>
                    <option value="1">1 Leg</option>
                    <option value="2">2 Legs</option>
                  </select>
                </FieldBox>
                {form.gender === 'Pair' ? (
                  <FieldBox label="Breeding Pair">
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        {form.breedingPair ? 'Yes' : 'No'}
                      </div>
                      <input
                        type="checkbox"
                        checked={form.breedingPair}
                        onChange={(e) => setForm((f) => ({ ...f, breedingPair: e.target.checked }))}
                        className="h-5 w-5 accent-sky-500"
                      />
                    </div>
                  </FieldBox>
                ) : (
                  <div className="hidden md:block" />
                )}
              </div>

              <FieldBox label="Personality (optional)">
                <textarea
                  value={form.personality}
                  onChange={(e) => setForm((f) => ({ ...f, personality: e.target.value }))}
                  placeholder="Personality"
                  rows={2}
                  className={FIELD_TEXTAREA}
                />
              </FieldBox>

              <FieldBox label="Full Details">
                <textarea
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Full details"
                  rows={4}
                  className={FIELD_TEXTAREA}
                />
              </FieldBox>

              <div className="rounded-3xl bg-slate-200/50 p-4 dark:bg-white/10">
                {uploadStatus && (
                  <div className="mb-4 rounded-xl bg-sky-500/10 px-4 py-2 text-sm font-black text-sky-600 dark:text-sky-400">
                    {uploadStatus}
                  </div>
                )}
                <div className="grid gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-sm font-black text-slate-900 dark:text-slate-100">
                        Thumbnail Media ({form.images.length}/5)
                      </div>
                      <label className={`rounded-xl px-3 py-2 text-xs font-black text-white transition ${uploadingMedia ? 'bg-sky-400 cursor-not-allowed' : 'bg-sky-500 hover:bg-sky-600'}`}>
                        {uploadingMedia ? 'Uploading...' : 'Upload'}
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.gif,.webp,.mp4"
                          multiple
                          className="hidden"
                          disabled={uploadingMedia}
                          onChange={(e) => {
                            const picked = Array.from(e.target.files || []).filter(Boolean)
                            e.target.value = ''
                            uploadMedia(picked)
                          }}
                        />
                      </label>
                    </div>

                    {form.images.length ? (
                      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {form.images.map((url, idx) => (
                          <div key={`${url}-${idx}`} className="relative overflow-hidden rounded-2xl bg-black/10">
                            {isVideoUrl(url) ? (
                              <video
                                src={`${url}#t=0.1`}
                                muted
                                playsInline
                                preload="metadata"
                                className="h-28 w-full object-cover"
                              />
                            ) : (
                              <img src={url} alt="Bird" className="h-28 w-full object-cover" />
                            )}
                            <button
                              type="button"
                              onClick={() => removeImageAt(idx)}
                              className="absolute right-2 top-2 rounded-xl bg-black/60 px-2 py-1 text-[11px] font-black text-white transition hover:bg-black/70"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-4 rounded-2xl bg-slate-200/60 px-4 py-5 text-sm font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                        Supported formats — Images: jpg | jpeg | png | gif | webp · Video: mp4
                      </div>
                    )}

                    <div className="mt-4">
                      <FieldBox label="Thumbnail URL (optional)">
                        <div className="flex gap-2">
                          <input
                            value={mediaLink}
                            onChange={(e) => setMediaLink(e.target.value)}
                            placeholder="Paste media URLs"
                            className={FIELD_INPUT}
                          />
                          <button
                            type="button"
                            onClick={addMediaLink}
                            className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-black text-white transition hover:bg-sky-600"
                          >
                            Add URL
                          </button>
                        </div>
                      </FieldBox>
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center rounded-xl bg-sky-500 px-4 py-3 text-sm font-black tracking-wide text-white transition hover:bg-sky-600 disabled:opacity-60"
              >
                {birdBusy ? 'Saving...' : editingId ? 'Save Changes' : 'Add Bird'}
              </button>
              </fieldset>
            </form>
          </div>

          <div className="glass rounded-3xl p-6 shadow-glass">
            <div className="text-sm font-black text-slate-900 dark:text-slate-100">Birds</div>
            <div className="mt-4 grid gap-3">
              {birds.length ? (
                birds.map((b) => {
                  const id = b._id || b.id
                  const media = normalizeMedia(b)
                  const actualThumb = b?.thumbnailUrl || media.find((u) => !isVideoUrl(u)) || ''
                  const thumb = b?.soldOut ? soldOutThumb : actualThumb
                  return (
                    <div
                      key={id}
                      className="grid gap-3 rounded-3xl bg-slate-200/50 p-4 dark:bg-white/10 md:grid-cols-[80px_1fr_auto]"
                    >
                      <div className="relative h-20 w-20 overflow-hidden rounded-2xl bg-black/10">
                        {thumb && (
                          <img
                            src={thumb}
                            alt={b.name}
                            className={`h-full w-full object-cover ${b?.soldOut ? 'grayscale' : ''}`}
                          />
                        )}
                        {b.soldOut && (
                          <div className="absolute left-2 top-2 rounded-xl bg-sunset-500 px-2 py-1 text-[11px] font-black text-white">
                            SOLD OUT
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-black text-slate-900 dark:text-slate-100">
                          {b.name}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {b.type} · {b.careLevel} · {b.ageMonths}m
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => toggleSoldOut(b)}
                            className="rounded-xl bg-slate-200/70 px-3 py-2 text-[11px] font-black text-slate-900 ring-1 ring-slate-300/70 transition hover:bg-slate-200/80 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10 dark:hover:bg-white/15"
                          >
                            {b.soldOut ? 'Mark Available' : 'Mark Sold Out'}
                          </button>
                          <button
                            type="button"
                            onClick={() => editBird(b)}
                            className="rounded-xl bg-sky-500 px-3 py-2 text-[11px] font-black text-white transition hover:bg-sky-600"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteBird(id)}
                            className="rounded-xl bg-sunset-500 px-3 py-2 text-[11px] font-black text-white transition hover:bg-sunset-600"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                      <div className="hidden md:block" />
                    </div>
                  )
                })
              ) : (
                <div className="rounded-2xl bg-slate-200/50 px-4 py-6 text-sm font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                  No birds yet.
                </div>
              )}
            </div>
          </div>
        </div>
      ) : uiTab === 'care-guide' ? (
        <div className="mt-10 glass rounded-3xl p-6 shadow-glass">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-black text-slate-900 dark:text-slate-100">Care Guide</div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pages['care-guide']?.busy}
                onClick={() => savePage('care-guide')}
                className="rounded-xl bg-sky-500 px-3 py-2 text-xs font-black text-white transition hover:bg-sky-600 disabled:opacity-50"
              >
                {pages['care-guide']?.busy ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                disabled={pages['care-guide']?.busy}
                onClick={() => loadPage('care-guide')}
                className="rounded-xl bg-white/40 px-3 py-2 text-xs font-black text-slate-900 transition hover:bg-white/50 disabled:opacity-50 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15"
              >
                Reload
              </button>
            </div>
          </div>

          {pages['care-guide']?.error && (
            <div className="mt-4 text-sm font-semibold text-sunset-600">{pages['care-guide'].error}</div>
          )}
          {pages['care-guide']?.notice && (
            <div className="mt-4 text-sm font-semibold text-leaf-600">{pages['care-guide'].notice}</div>
          )}

          <div className="mt-4 grid gap-3">
            <FieldBox label="Page Title">
              <input
                value={pages['care-guide']?.draft?.title || ''}
                onChange={(e) =>
                  setPages((p) => ({
                    ...p,
                    'care-guide': { ...p['care-guide'], draft: { ...p['care-guide'].draft, title: e.target.value } },
                  }))
                }
                className={FIELD_INPUT}
              />
            </FieldBox>
            <FieldBox label="Page Subtitle">
              <input
                value={pages['care-guide']?.draft?.subtitle || ''}
                onChange={(e) =>
                  setPages((p) => ({
                    ...p,
                    'care-guide': {
                      ...p['care-guide'],
                      draft: { ...p['care-guide'].draft, subtitle: e.target.value },
                    },
                  }))
                }
                className={FIELD_INPUT}
              />
            </FieldBox>
            <FieldBox label="Meta Description">
              <input
                value={pages['care-guide']?.draft?.metaDescription || ''}
                onChange={(e) =>
                  setPages((p) => ({
                    ...p,
                    'care-guide': {
                      ...p['care-guide'],
                      draft: { ...p['care-guide'].draft, metaDescription: e.target.value },
                    },
                  }))
                }
                className={FIELD_INPUT}
              />
            </FieldBox>

            <div className="mt-2 grid gap-3">
              <div className="text-xs font-black text-slate-700 dark:text-slate-200">Hero Media</div>

              <div className="glass rounded-3xl p-5 shadow-glass">
                <div className="text-xs font-black text-slate-900 dark:text-slate-100">Preview</div>
                <div className="mt-3 overflow-hidden rounded-3xl bg-black/10">
                  {pages['care-guide']?.draft?.heroMedia?.url ? (
                    pages['care-guide']?.draft?.heroMedia?.type === 'video' ? (
                      <div className="relative w-full aspect-video">
                        <video
                          src={`${pages['care-guide'].draft.heroMedia.url}#t=0.1`}
                          muted
                          playsInline
                          loop
                          autoPlay
                          preload="metadata"
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="relative w-full aspect-video">
                        <img
                          src={pages['care-guide'].draft.heroMedia.url}
                          alt="Care guide hero"
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      </div>
                    )
                  ) : (
                    <div className="grid aspect-video place-items-center text-sm font-semibold text-slate-600 dark:text-slate-300">
                      No hero media
                    </div>
                  )}
                </div>

                <div className="mt-3 grid gap-3">
                  <FieldBox label="Hero Media URL">
                    <input
                      value={pages['care-guide']?.draft?.heroMedia?.url || ''}
                      onChange={(e) =>
                        setPages((p) => {
                          const url = e.target.value
                          const type = /\.mp4(\?|#|$)/i.test(url)
                            ? 'video'
                            : /\.(jpg|jpeg|png|webp)(\?|#|$)/i.test(url)
                              ? 'image'
                              : ''
                          return {
                            ...p,
                            'care-guide': {
                              ...p['care-guide'],
                              draft: {
                                ...p['care-guide'].draft,
                                heroMedia: type ? { type, url } : { type: '', url: '' },
                              },
                            },
                          }
                        })
                      }
                      placeholder="/src/assets/care.mp4"
                      className={FIELD_INPUT}
                    />
                  </FieldBox>

                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-sky-500 px-3 py-2 text-xs font-black text-white transition hover:bg-sky-600">
                      Upload
                      <input
                        type="file"
                        accept=".mp4,.jpeg,.jpg,.png,.webp"
                        className="hidden"
                        onChange={async (e) => {
                          const picked = Array.from(e.target.files || []).filter(Boolean)
                          e.target.value = ''
                          const out = await uploadCareGuideHeroFiles(picked)
                          if (!out?.url) return
                          const url = String(out.url || '').trim()
                          const type = out.mime?.startsWith('video/') || /\.mp4(\?|#|$)/i.test(url) ? 'video' : 'image'
                          setPages((p) => ({
                            ...p,
                            'care-guide': {
                              ...p['care-guide'],
                              draft: { ...p['care-guide'].draft, heroMedia: { type, url } },
                            },
                          }))
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() =>
                        setPages((p) => ({
                          ...p,
                          'care-guide': {
                            ...p['care-guide'],
                            draft: { ...p['care-guide'].draft, heroMedia: { type: '', url: '' } },
                          },
                        }))
                      }
                      className="rounded-xl bg-white/40 px-3 py-2 text-xs font-black text-slate-900 transition hover:bg-white/50 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-black text-slate-700 dark:text-slate-200">Sections</div>
              <button
                type="button"
                onClick={() =>
                  setPages((p) => ({
                    ...p,
                    'care-guide': {
                      ...p['care-guide'],
                      draft: {
                        ...p['care-guide'].draft,
                        items: [
                          ...(Array.isArray(p['care-guide'].draft.items) ? p['care-guide'].draft.items : []),
                          { title: '', entries: [] },
                        ],
                      },
                    },
                  }))
                }
                className="rounded-xl bg-sky-500 px-3 py-2 text-xs font-black text-white transition hover:bg-sky-600"
              >
                Add Section
              </button>
            </div>

            <div className="grid gap-3">
              {(Array.isArray(pages['care-guide']?.draft?.items) ? pages['care-guide'].draft.items : []).map((it, idx) => (
                <div key={idx} className="glass rounded-3xl p-5 shadow-glass">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs font-black text-slate-900 dark:text-slate-100">{`Section ${idx + 1}`}</div>
                    <button
                      type="button"
                      onClick={() =>
                        setPages((p) => ({
                          ...p,
                          'care-guide': {
                            ...p['care-guide'],
                            draft: {
                              ...p['care-guide'].draft,
                              items: (Array.isArray(p['care-guide'].draft.items) ? p['care-guide'].draft.items : []).filter(
                                (_x, i) => i !== idx,
                              ),
                            },
                          },
                        }))
                      }
                      className="rounded-xl bg-sunset-500 px-3 py-2 text-xs font-black text-white transition hover:bg-sunset-600"
                    >
                      Remove
                    </button>
                  </div>
                  <div className="mt-4 grid gap-3">
                    <FieldBox label="Title">
                      <input
                        value={typeof it?.title === 'string' ? it.title : ''}
                        onChange={(e) =>
                          setPages((p) => ({
                            ...p,
                            'care-guide': {
                              ...p['care-guide'],
                              draft: {
                                ...p['care-guide'].draft,
                                items: (Array.isArray(p['care-guide'].draft.items) ? p['care-guide'].draft.items : []).map((x, i) =>
                                  i === idx ? { ...x, title: e.target.value } : x,
                                ),
                              },
                            },
                          }))
                        }
                        className={FIELD_INPUT}
                      />
                    </FieldBox>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs font-black text-slate-700 dark:text-slate-200">Lines</div>
                      <button
                        type="button"
                        onClick={() =>
                          setPages((p) => ({
                            ...p,
                            'care-guide': {
                              ...p['care-guide'],
                              draft: {
                                ...p['care-guide'].draft,
                                items: (Array.isArray(p['care-guide'].draft.items) ? p['care-guide'].draft.items : []).map((x, i) =>
                                  i === idx
                                    ? {
                                        ...x,
                                        entries: [
                                          ...(Array.isArray(x?.entries) ? x.entries : []),
                                          { label: '', detail: '' },
                                        ],
                                      }
                                    : x,
                                ),
                              },
                            },
                          }))
                        }
                        className="rounded-xl bg-sky-500 px-3 py-2 text-xs font-black text-white transition hover:bg-sky-600"
                      >
                        Add Line
                      </button>
                    </div>

                    <div className="grid gap-3">
                      {(Array.isArray(it?.entries) ? it.entries : []).map((en, entryIdx) => (
                        <div key={entryIdx} className="rounded-3xl bg-white/40 p-4 dark:bg-white/10">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="text-xs font-black text-slate-900 dark:text-slate-100">{`Line ${
                              entryIdx + 1
                            }`}</div>
                            <button
                              type="button"
                              onClick={() =>
                                setPages((p) => ({
                                  ...p,
                                  'care-guide': {
                                    ...p['care-guide'],
                                    draft: {
                                      ...p['care-guide'].draft,
                                      items: (Array.isArray(p['care-guide'].draft.items)
                                        ? p['care-guide'].draft.items
                                        : []
                                      ).map((x, i) =>
                                        i === idx
                                          ? {
                                              ...x,
                                              entries: (Array.isArray(x?.entries) ? x.entries : []).filter(
                                                (_row, j) => j !== entryIdx,
                                              ),
                                            }
                                          : x,
                                      ),
                                    },
                                  },
                                }))
                              }
                              className="rounded-xl bg-sunset-500 px-3 py-2 text-xs font-black text-white transition hover:bg-sunset-600"
                            >
                              Remove
                            </button>
                          </div>

                          <div className="mt-3 grid gap-3">
                            <FieldBox label="Text">
                              <input
                                value={typeof en?.label === 'string' ? en.label : ''}
                                onChange={(e) =>
                                  setPages((p) => ({
                                    ...p,
                                    'care-guide': {
                                      ...p['care-guide'],
                                      draft: {
                                        ...p['care-guide'].draft,
                                        items: (Array.isArray(p['care-guide'].draft.items)
                                          ? p['care-guide'].draft.items
                                          : []
                                        ).map((x, i) =>
                                          i === idx
                                            ? {
                                                ...x,
                                                entries: (Array.isArray(x?.entries) ? x.entries : []).map((row, j) =>
                                                  j === entryIdx ? { ...row, label: e.target.value } : row,
                                                ),
                                              }
                                            : x,
                                        ),
                                      },
                                    },
                                  }))
                                }
                                className={FIELD_INPUT}
                              />
                            </FieldBox>

                            <FieldBox label="Details">
                              <textarea
                                value={typeof en?.detail === 'string' ? en.detail : ''}
                                onChange={(e) =>
                                  setPages((p) => ({
                                    ...p,
                                    'care-guide': {
                                      ...p['care-guide'],
                                      draft: {
                                        ...p['care-guide'].draft,
                                        items: (Array.isArray(p['care-guide'].draft.items)
                                          ? p['care-guide'].draft.items
                                          : []
                                        ).map((x, i) =>
                                          i === idx
                                            ? {
                                                ...x,
                                                entries: (Array.isArray(x?.entries) ? x.entries : []).map((row, j) =>
                                                  j === entryIdx ? { ...row, detail: e.target.value } : row,
                                                ),
                                              }
                                            : x,
                                        ),
                                      },
                                    },
                                  }))
                                }
                                rows={4}
                                className={FIELD_TEXTAREA}
                              />
                            </FieldBox>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : uiTab === 'about' ? (
        <div className="mt-10 glass rounded-3xl p-6 shadow-glass">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-black text-slate-900 dark:text-slate-100">About</div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pages.about?.busy}
                onClick={() => savePage('about')}
                className="rounded-xl bg-sky-500 px-3 py-2 text-xs font-black text-white transition hover:bg-sky-600 disabled:opacity-50"
              >
                {pages.about?.busy ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                disabled={pages.about?.busy}
                onClick={() => loadPage('about')}
                className="rounded-xl bg-white/40 px-3 py-2 text-xs font-black text-slate-900 transition hover:bg-white/50 disabled:opacity-50 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15"
              >
                Reload
              </button>
            </div>
          </div>

          {pages.about?.error && <div className="mt-4 text-sm font-semibold text-sunset-600">{pages.about.error}</div>}
          {pages.about?.notice && <div className="mt-4 text-sm font-semibold text-leaf-600">{pages.about.notice}</div>}

          <div className="mt-4 grid gap-3">
            <FieldBox label="Page Title">
              <input
                value={pages.about?.draft?.title || ''}
                onChange={(e) => setPages((p) => ({ ...p, about: { ...p.about, draft: { ...p.about.draft, title: e.target.value } } }))}
                className={FIELD_INPUT}
              />
            </FieldBox>
            <FieldBox label="Page Subtitle">
              <input
                value={pages.about?.draft?.subtitle || ''}
                onChange={(e) =>
                  setPages((p) => ({ ...p, about: { ...p.about, draft: { ...p.about.draft, subtitle: e.target.value } } }))
                }
                className={FIELD_INPUT}
              />
            </FieldBox>
            <FieldBox label="Meta Description">
              <input
                value={pages.about?.draft?.metaDescription || ''}
                onChange={(e) =>
                  setPages((p) => ({
                    ...p,
                    about: { ...p.about, draft: { ...p.about.draft, metaDescription: e.target.value } },
                  }))
                }
                className={FIELD_INPUT}
              />
            </FieldBox>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-black text-slate-700 dark:text-slate-200">Cards</div>
              <button
                type="button"
                onClick={() =>
                  setPages((p) => ({
                    ...p,
                    about: {
                      ...p.about,
                      draft: { ...p.about.draft, cards: [...(Array.isArray(p.about.draft.cards) ? p.about.draft.cards : []), { title: '', body: '' }] },
                    },
                  }))
                }
                className="rounded-xl bg-sky-500 px-3 py-2 text-xs font-black text-white transition hover:bg-sky-600"
              >
                Add Card
              </button>
            </div>

            <div className="grid gap-3">
              {(Array.isArray(pages.about?.draft?.cards) ? pages.about.draft.cards : []).map((c, idx) => (
                <div key={idx} className="glass rounded-3xl p-5 shadow-glass">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs font-black text-slate-900 dark:text-slate-100">{`Card ${idx + 1}`}</div>
                    <button
                      type="button"
                      onClick={() =>
                        setPages((p) => ({
                          ...p,
                          about: {
                            ...p.about,
                            draft: {
                              ...p.about.draft,
                              cards: (Array.isArray(p.about.draft.cards) ? p.about.draft.cards : []).filter((_x, i) => i !== idx),
                            },
                          },
                        }))
                      }
                      className="rounded-xl bg-sunset-500 px-3 py-2 text-xs font-black text-white transition hover:bg-sunset-600"
                    >
                      Remove
                    </button>
                  </div>
                  <div className="mt-4 grid gap-3">
                    <FieldBox label="Title">
                      <input
                        value={typeof c?.title === 'string' ? c.title : ''}
                        onChange={(e) =>
                          setPages((p) => ({
                            ...p,
                            about: {
                              ...p.about,
                              draft: {
                                ...p.about.draft,
                                cards: (Array.isArray(p.about.draft.cards) ? p.about.draft.cards : []).map((x, i) =>
                                  i === idx ? { ...x, title: e.target.value } : x,
                                ),
                              },
                            },
                          }))
                        }
                        className={FIELD_INPUT}
                      />
                    </FieldBox>
                    <FieldBox label="Body">
                      <textarea
                        value={typeof c?.body === 'string' ? c.body : ''}
                        onChange={(e) =>
                          setPages((p) => ({
                            ...p,
                            about: {
                              ...p.about,
                              draft: {
                                ...p.about.draft,
                                cards: (Array.isArray(p.about.draft.cards) ? p.about.draft.cards : []).map((x, i) =>
                                  i === idx ? { ...x, body: e.target.value } : x,
                                ),
                              },
                            },
                          }))
                        }
                        rows={5}
                        className={FIELD_TEXTAREA}
                      />
                    </FieldBox>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : uiTab === 'contact' ? (
        <div className="mt-10 glass rounded-3xl p-6 shadow-glass">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-black text-slate-900 dark:text-slate-100">Contact</div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pages.contact?.busy}
                onClick={() => savePage('contact')}
                className="rounded-xl bg-sky-500 px-3 py-2 text-xs font-black text-white transition hover:bg-sky-600 disabled:opacity-50"
              >
                {pages.contact?.busy ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                disabled={pages.contact?.busy}
                onClick={() => loadPage('contact')}
                className="rounded-xl bg-white/40 px-3 py-2 text-xs font-black text-slate-900 transition hover:bg-white/50 disabled:opacity-50 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15"
              >
                Reload
              </button>
            </div>
          </div>

          {pages.contact?.error && (
            <div className="mt-4 text-sm font-semibold text-sunset-600">{pages.contact.error}</div>
          )}
          {pages.contact?.notice && (
            <div className="mt-4 text-sm font-semibold text-leaf-600">{pages.contact.notice}</div>
          )}

          <div className="mt-4 grid gap-3">
            <FieldBox label="Page Title">
              <input
                value={pages.contact?.draft?.title || ''}
                onChange={(e) =>
                  setPages((p) => ({
                    ...p,
                    contact: { ...p.contact, draft: { ...p.contact.draft, title: e.target.value } },
                  }))
                }
                className={FIELD_INPUT}
              />
            </FieldBox>
            <FieldBox label="Page Subtitle">
              <input
                value={pages.contact?.draft?.subtitle || ''}
                onChange={(e) =>
                  setPages((p) => ({
                    ...p,
                    contact: { ...p.contact, draft: { ...p.contact.draft, subtitle: e.target.value } },
                  }))
                }
                className={FIELD_INPUT}
              />
            </FieldBox>
            <FieldBox label="Meta Description">
              <input
                value={pages.contact?.draft?.metaDescription || ''}
                onChange={(e) =>
                  setPages((p) => ({
                    ...p,
                    contact: { ...p.contact, draft: { ...p.contact.draft, metaDescription: e.target.value } },
                  }))
                }
                className={FIELD_INPUT}
              />
            </FieldBox>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-black text-slate-700 dark:text-slate-200">Cards</div>
              <button
                type="button"
                onClick={() =>
                  setPages((p) => ({
                    ...p,
                    contact: {
                      ...p.contact,
                      draft: {
                        ...p.contact.draft,
                        cards: [
                          ...(Array.isArray(p.contact.draft.cards) ? p.contact.draft.cards : []),
                          { title: '', body: '', actionType: 'none', actionLabel: '', phoneE164: '', message: '', url: '' },
                        ],
                      },
                    },
                  }))
                }
                className="rounded-xl bg-sky-500 px-3 py-2 text-xs font-black text-white transition hover:bg-sky-600"
              >
                Add Card
              </button>
            </div>

            <div className="grid gap-3">
              {(Array.isArray(pages.contact?.draft?.cards) ? pages.contact.draft.cards : []).map((c, idx) => (
                <div key={idx} className="glass rounded-3xl p-5 shadow-glass">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs font-black text-slate-900 dark:text-slate-100">{`Card ${idx + 1}`}</div>
                    <button
                      type="button"
                      onClick={() =>
                        setPages((p) => ({
                          ...p,
                          contact: {
                            ...p.contact,
                            draft: {
                              ...p.contact.draft,
                              cards: (Array.isArray(p.contact.draft.cards) ? p.contact.draft.cards : []).filter((_x, i) => i !== idx),
                            },
                          },
                        }))
                      }
                      className="rounded-xl bg-sunset-500 px-3 py-2 text-xs font-black text-white transition hover:bg-sunset-600"
                    >
                      Remove
                    </button>
                  </div>
                  <div className="mt-4 grid gap-3">
                    <FieldBox label="Title">
                      <input
                        value={typeof c?.title === 'string' ? c.title : ''}
                        onChange={(e) =>
                          setPages((p) => ({
                            ...p,
                            contact: {
                              ...p.contact,
                              draft: {
                                ...p.contact.draft,
                                cards: (Array.isArray(p.contact.draft.cards) ? p.contact.draft.cards : []).map((x, i) =>
                                  i === idx ? { ...x, title: e.target.value } : x,
                                ),
                              },
                            },
                          }))
                        }
                        className={FIELD_INPUT}
                      />
                    </FieldBox>
                    <FieldBox label="Body">
                      <textarea
                        value={typeof c?.body === 'string' ? c.body : ''}
                        onChange={(e) =>
                          setPages((p) => ({
                            ...p,
                            contact: {
                              ...p.contact,
                              draft: {
                                ...p.contact.draft,
                                cards: (Array.isArray(p.contact.draft.cards) ? p.contact.draft.cards : []).map((x, i) =>
                                  i === idx ? { ...x, body: e.target.value } : x,
                                ),
                              },
                            },
                          }))
                        }
                        rows={4}
                        className={FIELD_TEXTAREA}
                      />
                    </FieldBox>
                    <FieldBox label="Action Type">
                      <select
                        value={c?.actionType || 'none'}
                        onChange={(e) =>
                          setPages((p) => ({
                            ...p,
                            contact: {
                              ...p.contact,
                              draft: {
                                ...p.contact.draft,
                                cards: (Array.isArray(p.contact.draft.cards) ? p.contact.draft.cards : []).map((x, i) =>
                                  i === idx ? { ...x, actionType: e.target.value } : x,
                                ),
                              },
                            },
                          }))
                        }
                        className={FIELD_SELECT}
                      >
                        {['none', 'whatsapp', 'url'].map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </FieldBox>
                    <FieldBox label="Action Label">
                      <input
                        value={typeof c?.actionLabel === 'string' ? c.actionLabel : ''}
                        onChange={(e) =>
                          setPages((p) => ({
                            ...p,
                            contact: {
                              ...p.contact,
                              draft: {
                                ...p.contact.draft,
                                cards: (Array.isArray(p.contact.draft.cards) ? p.contact.draft.cards : []).map((x, i) =>
                                  i === idx ? { ...x, actionLabel: e.target.value } : x,
                                ),
                              },
                            },
                          }))
                        }
                        className={FIELD_INPUT}
                      />
                    </FieldBox>
                    <div className="grid gap-3 md:grid-cols-2">
                      <FieldBox label="Phone (WhatsApp)">
                        <input
                          value={typeof c?.phoneE164 === 'string' ? c.phoneE164 : ''}
                          onChange={(e) =>
                            setPages((p) => ({
                              ...p,
                              contact: {
                                ...p.contact,
                                draft: {
                                  ...p.contact.draft,
                                  cards: (Array.isArray(p.contact.draft.cards) ? p.contact.draft.cards : []).map((x, i) =>
                                    i === idx ? { ...x, phoneE164: e.target.value } : x,
                                  ),
                                },
                              },
                            }))
                          }
                          className={FIELD_INPUT}
                        />
                      </FieldBox>
                      <FieldBox label="URL">
                        <input
                          value={typeof c?.url === 'string' ? c.url : ''}
                          onChange={(e) =>
                            setPages((p) => ({
                              ...p,
                              contact: {
                                ...p.contact,
                                draft: {
                                  ...p.contact.draft,
                                  cards: (Array.isArray(p.contact.draft.cards) ? p.contact.draft.cards : []).map((x, i) =>
                                    i === idx ? { ...x, url: e.target.value } : x,
                                  ),
                                },
                              },
                            }))
                          }
                          className={FIELD_INPUT}
                        />
                      </FieldBox>
                    </div>
                    <FieldBox label="WhatsApp Message">
                      <textarea
                        value={typeof c?.message === 'string' ? c.message : ''}
                        onChange={(e) =>
                          setPages((p) => ({
                            ...p,
                            contact: {
                              ...p.contact,
                              draft: {
                                ...p.contact.draft,
                                cards: (Array.isArray(p.contact.draft.cards) ? p.contact.draft.cards : []).map((x, i) =>
                                  i === idx ? { ...x, message: e.target.value } : x,
                                ),
                              },
                            },
                          }))
                        }
                        rows={4}
                        className={FIELD_TEXTAREA}
                      />
                    </FieldBox>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : uiTab === 'hero' && isAdmin ? (
        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="glass rounded-3xl p-6 shadow-glass">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-black text-slate-900 dark:text-slate-100">Hero Media</div>
              <button
                type="button"
                onClick={loadHeroMedia}
                disabled={heroBusy}
                className="rounded-xl bg-slate-200/70 px-3 py-2 text-xs font-black text-slate-900 ring-1 ring-slate-300/70 transition hover:bg-slate-200/80 disabled:opacity-50 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10 dark:hover:bg-white/15"
              >
                Reload
              </button>
            </div>

            {heroError && <div className="mt-4 text-sm font-semibold text-sunset-600">{heroError}</div>}
            {heroNotice && <div className="mt-4 text-sm font-semibold text-leaf-600">{heroNotice}</div>}

            <form onSubmit={saveHeroMedia} className="mt-4 grid gap-3">
              <FieldBox label="Hero Media Type">
                <select
                  value={heroType}
                  onChange={(e) => {
                    setHeroType(e.target.value)
                    setHeroNotice('')
                    setHeroError('')
                  }}
                  className={FIELD_SELECT}
                >
                  {['video', 'image'].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </FieldBox>

              <FieldBox label="Hero Media URL">
                <input
                  value={heroUrl}
                  onChange={(e) => {
                    setHeroUrl(e.target.value)
                    setHeroNotice('')
                    setHeroError('')
                  }}
                  placeholder="Hero media URL"
                  className={FIELD_INPUT}
                />
              </FieldBox>

              <label className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-sky-500 px-4 py-3 text-sm font-black tracking-wide text-white transition hover:bg-sky-600">
                Upload File
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.gif,.webp,.mp4"
                  className="hidden"
                  onChange={async (e) => {
                    const picked = Array.from(e.target.files || []).filter(Boolean)
                    e.target.value = ''
                    const out = await uploadHeroFiles(picked)
                    if (!out?.url) return
                    const nextUrl = String(out.url || '').trim()
                    const nextType = out.mime === 'video/mp4' || isVideoUrl(nextUrl) ? 'video' : 'image'
                    setHeroUrl(nextUrl)
                    setHeroType(nextType)
                  }}
                />
              </label>

              <button
                type="submit"
                disabled={heroBusy}
                className="inline-flex w-full items-center justify-center rounded-xl bg-sky-500 px-4 py-3 text-sm font-black tracking-wide text-white transition hover:bg-sky-600 disabled:opacity-50"
              >
                {heroBusy ? 'Saving...' : 'Save Hero'}
              </button>
            </form>
          </div>

          <div className="glass rounded-3xl p-6 shadow-glass">
            <div className="text-sm font-black text-slate-900 dark:text-slate-100">Preview</div>
            <div className="mt-4 overflow-hidden rounded-3xl bg-black/10">
              {heroUrl ? (
                heroType === 'video' ? (
                  <video
                    src={`${heroUrl}#t=0.1`}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-64 w-full object-cover"
                  />
                ) : (
                  <img src={heroUrl} alt="Hero preview" className="h-64 w-full object-cover" />
                )
              ) : heroMedia.url ? (
                heroMedia.type === 'video' ? (
                  <video
                    src={`${heroMedia.url}#t=0.1`}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-64 w-full object-cover"
                  />
                ) : (
                  <img src={heroMedia.url} alt="Hero" className="h-64 w-full object-cover" />
                )
              ) : (
                <div className="grid h-64 place-items-center text-sm font-semibold text-slate-600 dark:text-slate-300">
                  No hero media set.
                </div>
              )}
            </div>

            <div className="mt-4 rounded-2xl bg-slate-200/50 px-4 py-3 text-xs font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
              Current: {heroMedia.type ? `${heroMedia.type} · ${heroMedia.url}` : 'Default fallback'}
            </div>
          </div>
        </div>
      ) : uiTab === 'login' && isAdmin ? (
        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="glass rounded-3xl p-6 shadow-glass">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-black text-slate-900 dark:text-slate-100">Login Background</div>
              <button
                type="button"
                onClick={loadLoginMedia}
                disabled={loginBusy}
                className="rounded-xl bg-slate-200/70 px-3 py-2 text-xs font-black text-slate-900 ring-1 ring-slate-300/70 transition hover:bg-slate-200/80 disabled:opacity-50 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10 dark:hover:bg-white/15"
              >
                Reload
              </button>
            </div>

            {loginError && <div className="mt-4 text-sm font-semibold text-sunset-600">{loginError}</div>}
            {loginNotice && <div className="mt-4 text-sm font-semibold text-leaf-600">{loginNotice}</div>}

            <form onSubmit={saveLoginMedia} className="mt-4 grid gap-3">
              <FieldBox label="Login Video URL (.mp4)">
                <input
                  value={loginUrl}
                  onChange={(e) => {
                    setLoginUrl(e.target.value)
                    setLoginNotice('')
                    setLoginError('')
                  }}
                  placeholder="Login video URL"
                  className={FIELD_INPUT}
                />
              </FieldBox>

              <label className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-sky-500 px-4 py-3 text-sm font-black tracking-wide text-white transition hover:bg-sky-600">
                Upload Video
                <input
                  type="file"
                  accept=".mp4"
                  className="hidden"
                  onChange={async (e) => {
                    const picked = Array.from(e.target.files || []).filter(Boolean)
                    e.target.value = ''
                    const out = await uploadLoginFiles(picked)
                    if (!out?.url) return
                    const nextUrl = String(out.url || '').trim()
                    setLoginUrl(nextUrl)
                  }}
                />
              </label>

              <button
                type="submit"
                disabled={loginBusy}
                className="inline-flex w-full items-center justify-center rounded-xl bg-sky-500 px-4 py-3 text-sm font-black tracking-wide text-white transition hover:bg-sky-600 disabled:opacity-50"
              >
                {loginBusy ? 'Saving...' : 'Save Login Video'}
              </button>
            </form>
          </div>

          <div className="glass rounded-3xl p-6 shadow-glass">
            <div className="text-sm font-black text-slate-900 dark:text-slate-100">Preview</div>
            <div className="mt-4 overflow-hidden rounded-3xl bg-black/10">
              {loginUrl || loginMedia.url ? (
                <video
                  src={`${(loginUrl || loginMedia.url)}#t=0.1`}
                  muted
                  playsInline
                  preload="metadata"
                  className="h-64 w-full object-cover"
                />
              ) : (
                <div className="grid h-64 place-items-center text-sm font-semibold text-slate-600 dark:text-slate-300">
                  Default fallback
                </div>
              )}
            </div>

            <div className="mt-4 rounded-2xl bg-slate-200/50 px-4 py-3 text-xs font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
              Current: {loginMedia.url ? loginMedia.url : 'Default fallback'}
            </div>
          </div>
        </div>
      ) : uiTab === 'users' && isAdmin ? (
        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="glass rounded-3xl p-6 shadow-glass">
            <div className="text-sm font-black text-slate-900 dark:text-slate-100">Add User</div>
            {usersError && <div className="mt-4 text-sm font-semibold text-sunset-600">{usersError}</div>}
            <form onSubmit={createUser} className="mt-4 grid gap-3">
              <FieldBox label="Username">
                <input
                  value={userForm.username}
                  onChange={(e) => setUserForm((f) => ({ ...f, username: e.target.value }))}
                  placeholder="Username"
                  className={FIELD_INPUT}
                />
              </FieldBox>
              <FieldBox label="Password">
                <input
                  value={userForm.password}
                  onChange={(e) => setUserForm((f) => ({ ...f, password: e.target.value }))}
                  placeholder="Password"
                  type="password"
                  className={FIELD_INPUT}
                />
              </FieldBox>
              <FieldBox label="Role">
                <select
                  value={userForm.role}
                  onChange={(e) => setUserForm((f) => ({ ...f, role: e.target.value }))}
                  className={FIELD_SELECT}
                >
                  {['moderator', 'admin'].map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </FieldBox>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center rounded-xl bg-sky-500 px-4 py-3 text-sm font-black tracking-wide text-white transition hover:bg-sky-600"
              >
                Create User
              </button>
            </form>
          </div>

          <div className="glass rounded-3xl p-6 shadow-glass">
            <div className="text-sm font-black text-slate-900 dark:text-slate-100">Users</div>
            <div className="mt-4 grid gap-3">
              {users.length ? (
                users.map((u) => {
                  const id = u._id || u.id
                  return (
                    <div key={id} className="rounded-3xl bg-slate-200/50 p-4 dark:bg-white/10">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-black text-slate-900 dark:text-slate-100">
                            {u.username}
                          </div>
                          <div className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                            {u.role} · {u.active ? 'active' : 'disabled'}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              openRenamePrompt(id, u.username || '')
                            }}
                            className="rounded-xl bg-slate-200/70 px-3 py-2 text-[11px] font-black text-slate-900 ring-1 ring-slate-300/70 transition hover:bg-slate-200/80 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10 dark:hover:bg-white/15"
                          >
                            Rename
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              openPasswordPrompt(id)
                            }}
                            className="rounded-xl bg-slate-200/70 px-3 py-2 text-[11px] font-black text-slate-900 ring-1 ring-slate-300/70 transition hover:bg-slate-200/80 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10 dark:hover:bg-white/15"
                          >
                            Set Password
                          </button>
                          <select
                            value={u.role}
                            onChange={(e) => updateUser(id, { role: e.target.value })}
                            className="rounded-xl bg-slate-200/70 px-3 py-2 text-[11px] font-black text-slate-900 ring-1 ring-slate-300/70 transition hover:bg-slate-200/80 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10 dark:hover:bg-white/15"
                          >
                            {['moderator', 'admin'].map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => updateUser(id, { active: !u.active })}
                            className="rounded-xl bg-sky-500 px-3 py-2 text-[11px] font-black text-white transition hover:bg-sky-600"
                          >
                            {u.active ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteUser(id)}
                            className="rounded-xl bg-sunset-500 px-3 py-2 text-[11px] font-black text-white transition hover:bg-sunset-600"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })
              ) : (
                <div className="rounded-2xl bg-slate-200/50 px-4 py-6 text-sm font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                  No users yet.
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-10 glass rounded-3xl p-6 shadow-glass">
          <div className="text-sm font-black text-slate-900 dark:text-slate-100">Adoption Inquiries</div>
          <div className="mt-4 grid gap-3">
            {inquiries.length ? (
              inquiries.map((it) => (
                <div
                  key={it._id || it.id}
                  className="grid gap-2 rounded-2xl bg-slate-200/50 px-4 py-3 text-sm dark:bg-white/10"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="font-black text-slate-900 dark:text-slate-100">
                      {it.birdName || 'Unknown bird'}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateInquiryStatus(it._id || it.id, 'done')}
                        className={`rounded-xl p-2 text-lg transition ${
                          inquiryStatusValue(it.status) === 'done'
                            ? 'text-sky-600'
                            : 'text-slate-700 dark:text-slate-500'
                        }`}
                        aria-label="Mark as done"
                      >
                        <span className="sr-only">Like</span>
                        <i className="fa-solid fa-thumbs-up" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateInquiryStatus(it._id || it.id, 'rejected')}
                        className={`rounded-xl p-2 text-lg transition ${
                          inquiryStatusValue(it.status) === 'rejected'
                            ? 'text-sunset-600'
                            : 'text-slate-700 dark:text-slate-500'
                        }`}
                        aria-label="Mark as rejected"
                      >
                        <span className="sr-only">Dislike</span>
                        <i className="fa-solid fa-thumbs-down" aria-hidden="true" />
                      </button>
                      <a
                        href={customerChatHref(it.customerPhone) || '#'}
                        target="_blank"
                        rel="noreferrer"
                        className={`rounded-xl p-2 text-lg transition ${
                          customerChatHref(it.customerPhone)
                            ? 'text-leaf-600'
                            : 'text-slate-700 dark:text-slate-500 cursor-not-allowed pointer-events-none'
                        }`}
                        aria-label="Chat"
                      >
                        <span className="sr-only">Chat</span>
                        <i className="fa-solid fa-headset" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {it.createdAt ? new Date(it.createdAt).toLocaleString() : ''}
                  </div>
                  {String(it.customerPhone || '').trim() && (
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Mobile: {String(it.customerPhone || '').trim()}
                    </div>
                  )}
                  {it.message && (
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {it.message}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="rounded-2xl bg-slate-200/50 px-4 py-6 text-sm font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                No inquiries logged yet.
              </div>
            )}
          </div>
        </div>
      )}

      {userPrompt.open && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeUserPrompt()
          }}
          role="dialog"
          aria-modal="true"
          aria-label={userPrompt.title || 'Confirm'}
        >
          <div className="w-full max-w-md glass rounded-[28px] p-6 shadow-lift">
            <div className="flex items-start justify-between gap-3">
              <div className="text-sm font-black text-slate-900 dark:text-slate-100">{userPrompt.title}</div>
              <button
                type="button"
                onClick={closeUserPrompt}
                className="rounded-xl bg-white/40 px-3 py-2 text-xs font-black text-slate-900 transition hover:bg-white/50 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15"
              >
                Close
              </button>
            </div>

            <form onSubmit={submitUserPrompt} className="mt-4 grid gap-3">
              <FieldBox label={userPrompt.label || ''}>
                <input
                  value={userPrompt.value}
                  onChange={(e) => setUserPrompt((p) => ({ ...p, value: e.target.value, error: '' }))}
                  placeholder={userPrompt.placeholder}
                  type={userPrompt.inputType}
                  autoFocus
                  autoComplete={userPrompt.inputType === 'password' ? 'new-password' : 'off'}
                  className={FIELD_INPUT}
                />
              </FieldBox>

              {userPrompt.error && <div className="text-sm font-semibold text-sunset-600">{userPrompt.error}</div>}

              <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeUserPrompt}
                  className="inline-flex items-center justify-center rounded-xl bg-slate-200/70 px-4 py-3 text-sm font-black text-slate-900 ring-1 ring-slate-300/70 transition hover:bg-slate-200/80 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10 dark:hover:bg-white/15"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={userPrompt.busy}
                  className="inline-flex items-center justify-center rounded-xl bg-sky-500 px-4 py-3 text-sm font-black tracking-wide text-white transition hover:bg-sky-600 disabled:opacity-60"
                >
                  {userPrompt.busy ? 'Saving...' : 'OK'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
