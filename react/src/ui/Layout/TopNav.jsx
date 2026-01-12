import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { BRAND } from '../../lib/constants'
import { openAdminPortal } from '../../lib/storage'
import logo from '../../assets/logo.png'
import ThemeToggle from '../components/ThemeToggle'

function NavItem({ to, children }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `rounded-xl px-3 py-2 text-sm font-semibold tracking-wide transition ${
          isActive
            ? 'bg-sky-500/15 text-sky-800 dark:text-sky-200'
            : 'text-slate-700 hover:bg-white/40 dark:text-slate-200 dark:hover:bg-white/10'
        }`
      }
    >
      {children}
    </NavLink>
  )
}

export default function TopNav() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const adminHoldTimerRef = useRef(null)
  const activeTouchIdsRef = useRef(new Set())
  const firstTouchAtRef = useRef(0)
  const adminTouchArmedRef = useRef(false)

  const goAdmin = () => {
    openAdminPortal()
    setOpen(false)
    navigate('/')
  }

  const clearAdminHold = () => {
    if (!adminHoldTimerRef.current) return
    window.clearTimeout(adminHoldTimerRef.current)
    adminHoldTimerRef.current = null
  }

  const startAdminHold = () => {
    clearAdminHold()
    adminHoldTimerRef.current = window.setTimeout(() => {
      adminHoldTimerRef.current = null
      goAdmin()
    }, 5000)
  }

  useEffect(() => {
    return () => clearAdminHold()
  }, [])

  return (
    <header className="fixed top-0 z-40 h-[80px] w-full border-b border-white/30 bg-white/40 backdrop-blur-glass dark:border-white/10 dark:bg-slate-950/20">
      <div className="mx-auto flex h-full w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          to="/"
          className="flex items-center"
          onClick={(e) => {
            if (!adminTouchArmedRef.current) return
            e.preventDefault()
          }}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            if (e.pointerType === 'touch') {
              activeTouchIdsRef.current.add(e.pointerId)

              if (activeTouchIdsRef.current.size === 1) {
                firstTouchAtRef.current = Date.now()
                adminTouchArmedRef.current = false
                clearAdminHold()
                return
              }

              if (activeTouchIdsRef.current.size === 2) {
                const dt = Date.now() - firstTouchAtRef.current
                if (dt <= 450) {
                  adminTouchArmedRef.current = true
                  e.preventDefault()
                  startAdminHold()
                } else {
                  adminTouchArmedRef.current = false
                  clearAdminHold()
                }
                return
              }

              adminTouchArmedRef.current = false
              clearAdminHold()
              return
            }

            if (e.button !== 2) return
            e.preventDefault()
            startAdminHold()
          }}
          onPointerUp={(e) => {
            if (e.pointerType === 'touch') {
              activeTouchIdsRef.current.delete(e.pointerId)
              if (activeTouchIdsRef.current.size < 2) {
                adminTouchArmedRef.current = false
                clearAdminHold()
              }
              return
            }

            if (e.button !== 2) return
            e.preventDefault()
            clearAdminHold()
          }}
          onPointerCancel={(e) => {
            if (e.pointerType === 'touch') {
              activeTouchIdsRef.current.delete(e.pointerId)
              adminTouchArmedRef.current = false
            }
            clearAdminHold()
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'touch') {
              activeTouchIdsRef.current.delete(e.pointerId)
              if (activeTouchIdsRef.current.size < 2) adminTouchArmedRef.current = false
            }
            clearAdminHold()
          }}
        >
          <div className="grid h-full w-[140px] place-items-center sm:w-[180px]">
            <img src={logo} alt={`${BRAND.name} logo`} className="h-full w-full object-contain" />
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          <NavItem to="/">Home</NavItem>
          <NavItem to="/birds">Birds</NavItem>
          <NavItem to="/care-guide">Care Guide</NavItem>
          <NavItem to="/about">About</NavItem>
          <NavItem to="/contact">Contact</NavItem>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-11 w-11 items-center justify-center text-slate-900 transition hover:text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 active:scale-[0.98] dark:text-slate-100 dark:hover:text-white md:hidden"
            aria-label="Menu"
          >
            <i className={`fa-solid ${open ? 'fa-xmark' : 'fa-bars'} text-2xl`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {open && (
        <div className="mx-auto w-full max-w-6xl px-4 pb-4 sm:px-6 md:hidden">
          <div className="grid gap-2 rounded-3xl bg-white p-3 shadow-glass ring-1 ring-slate-200 dark:bg-slate-950 dark:ring-white/10">
            <NavLink
              to="/"
              onClick={() => setOpen(false)}
              className="rounded-2xl px-4 py-3 text-sm font-black text-slate-900 hover:bg-white/40 dark:text-slate-100 dark:hover:bg-white/10"
            >
              Home
            </NavLink>
            <NavLink
              to="/birds"
              onClick={() => setOpen(false)}
              className="rounded-2xl px-4 py-3 text-sm font-black text-slate-900 hover:bg-white/40 dark:text-slate-100 dark:hover:bg-white/10"
            >
              Birds for Adoption
            </NavLink>
            <NavLink
              to="/care-guide"
              onClick={() => setOpen(false)}
              className="rounded-2xl px-4 py-3 text-sm font-black text-slate-900 hover:bg-white/40 dark:text-slate-100 dark:hover:bg-white/10"
            >
              Bird Care Guide
            </NavLink>
            <NavLink
              to="/about"
              onClick={() => setOpen(false)}
              className="rounded-2xl px-4 py-3 text-sm font-black text-slate-900 hover:bg-white/40 dark:text-slate-100 dark:hover:bg-white/10"
            >
              About
            </NavLink>
            <NavLink
              to="/contact"
              onClick={() => setOpen(false)}
              className="rounded-2xl px-4 py-3 text-sm font-black text-slate-900 hover:bg-white/40 dark:text-slate-100 dark:hover:bg-white/10"
            >
              Contact
            </NavLink>
          </div>
        </div>
      )}
    </header>
  )
}

