import { Link } from 'react-router-dom'
import { BRAND } from '../../lib/constants'
import logo from '../../assets/logo.png'

export default function Footer() {
  return (
    <footer className="border-t border-white/30 bg-white/30 backdrop-blur-glass dark:border-white/10 dark:bg-slate-950/20">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 px-4 py-10 sm:px-6 lg:grid-cols-3 lg:px-8 md:grid-cols-2">
        <div>
          <div className="flex items-center gap-3">
            <div className="grid h-[80px] w-[180px] place-items-center overflow-hidden rounded-2xl">
              <img src={logo} alt={`${BRAND.name} logo`} className="h-full w-full object-contain p-1.5" />
            </div>
            <div className="hidden text-sm font-black tracking-wide text-slate-900 dark:text-slate-100">
              {BRAND.name}
            </div>
          </div>
          <p className="mt-3 max-w-sm text-sm text-slate-600 dark:text-slate-300">
            Emotional adoption, premium care guidance, and a nature-first promise. We match humans
            with birds that truly fit their life.
          </p>
        </div>

        <div className="text-sm">
          <div className="font-black text-slate-900 dark:text-slate-100">Explore</div>
          <div className="mt-3 grid gap-2 text-slate-600 dark:text-slate-300">
            <Link className="w-fit hover:text-sky-600" to="/birds">
              Birds for Adoption
            </Link>
            <Link className="w-fit hover:text-sky-600" to="/care-guide">
              Bird Care Guide
            </Link>
            <Link className="w-fit hover:text-sky-600" to="/about">
              About
            </Link>
          </div>
        </div>

        <div className="text-sm">
          <div className="font-black text-slate-900 dark:text-slate-100">Trust</div>
          <div className="mt-3 grid gap-2 text-slate-600 dark:text-slate-300">
            <div>Verified care practices</div>
            <div>Adoption-first (no cart)</div>
            <div>WhatsApp-first support</div>
          </div>
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 pb-10 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>© {new Date().getFullYear()} {BRAND.name}. Crafted with care.</div>
        <div className="sm:text-right">
          <span>Designed by: </span>
          <a
            href="https://alienshanu.me"
            target="_blank"
            rel="noreferrer"
            className="text-blue-600 hover:text-blue-700"
          >
            Alien Shanu
          </a>
        </div>
      </div>
    </footer>
  )
}
