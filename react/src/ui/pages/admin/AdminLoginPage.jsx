import axios from 'axios'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { API, BRAND } from '../../../lib/constants'
import { setTitle } from '../../../lib/seo'
import { closeAdminPortal, loadAdminToken, saveAdminRole, saveAdminToken } from '../../../lib/storage'
import loginVideo from '../../../assets/login.mp4'

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [backgroundUrl, setBackgroundUrl] = useState('')

  useEffect(() => {
    setTitle(`${BRAND.name} — Admin Login`)
    const token = loadAdminToken()
    if (token) navigate('/')
  }, [navigate])

  useEffect(() => {
    let alive = true
    axios
      .get(`${API.base}/login-media`)
      .then((res) => {
        if (!alive) return
        const next = res?.data && typeof res.data === 'object' ? res.data : null
        const url = typeof next?.url === 'string' ? next.url.trim() : ''
        setBackgroundUrl(url)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await axios.post(`${API.base}/admin/login`, { username, password })
      const token = res.data?.token
      const role = res.data?.role
      if (!token) throw new Error('no-token')
      saveAdminToken(token)
      saveAdminRole(role || '')
      navigate('/')
    } catch {
      setError('Login failed')
    } finally {
      setLoading(false)
    }
  }

  const close = () => {
    closeAdminPortal()
    navigate('/')
  }

  const mediaUrl = backgroundUrl || loginVideo

  return (
    <section className="relative min-h-[100svh] overflow-hidden hero-sky">
      <div className="absolute inset-0">
        <video
          className="absolute inset-0 h-full w-full object-cover object-center"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-label="Login background video"
        >
          <source src={mediaUrl} type="video/mp4" />
        </video>
      </div>

      <div className="relative flex min-h-[100svh] w-full items-center justify-start py-24 pl-4 pr-4 sm:pl-[80px] sm:pr-6 lg:pr-8">
        <div className="w-full max-w-md">
          <div className="glass rounded-[28px] p-7 shadow-glass">
            <div className="flex items-start justify-between gap-3">
              <div className="text-lg font-black text-slate-900 dark:text-slate-100">Admin Login</div>
              <button
                type="button"
                onClick={close}
                className="rounded-xl bg-white/40 px-3 py-2 text-xs font-black text-slate-900 transition hover:bg-white/50 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15"
              >
                Close
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Basic auth for bird management and inquiry logs.
            </p>

            <form onSubmit={onSubmit} className="mt-6 grid gap-3">
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                className="w-full rounded-2xl bg-white/60 px-4 py-3 text-sm font-semibold text-slate-900 outline-none ring-1 ring-white/40 transition focus:ring-2 focus:ring-sky-400/60 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10"
              />
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                type="password"
                className="w-full rounded-2xl bg-white/60 px-4 py-3 text-sm font-semibold text-slate-900 outline-none ring-1 ring-white/40 transition focus:ring-2 focus:ring-sky-400/60 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10"
              />
              {error && <div className="text-sm font-semibold text-sunset-600">{error}</div>}
              <button
                type="submit"
                disabled={loading}
                className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-sky-500 px-4 py-3 text-sm font-black tracking-wide text-white transition hover:bg-sky-600 disabled:opacity-60"
              >
                {loading ? 'Signing in...' : 'Login'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  )
}
