import { motion } from 'framer-motion'
import axios from 'axios'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { API, BRAND } from '../../lib/constants'
import { playChirp } from '../../lib/sound'
import heroImage from '../../assets/hero.gif'
import heroVideo from '../../assets/hero.mp4'
import Button from './Button'

export default function Hero() {
  const [heroMedia, setHeroMedia] = useState({ type: '', url: '' })
  const [videoFailed, setVideoFailed] = useState(false)

  useEffect(() => {
    let alive = true
    axios
      .get(`${API.base}/hero-media`)
      .then((res) => {
        if (!alive) return
        const next = res?.data && typeof res.data === 'object' ? res.data : null
        const type = next?.type === 'image' || next?.type === 'video' ? next.type : ''
        const url = typeof next?.url === 'string' ? next.url.trim() : ''
        setVideoFailed(false)
        setHeroMedia({ type, url })
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  const tag = useMemo(
    () => ['Adopt a Life, Not a Cage.', 'From Our Care to Your Heart.', 'Care Beyond Adoption.'],
    [],
  )

  const preferredType = heroMedia.type === 'image' || heroMedia.type === 'video' ? heroMedia.type : 'video'
  const mediaType = preferredType === 'video' && !videoFailed ? 'video' : 'image'
  const mediaUrl =
    mediaType === 'video'
      ? heroMedia.url || heroVideo
      : heroMedia.url
        ? heroMedia.url
        : heroImage

  return (
    <section className="relative min-h-[100svh] overflow-hidden hero-sky">
      <div className="cloud-layer">
        <div className="cloud" style={{ '--top': '14%', '--w': '320px', '--o': 0.34, '--d': '64s' }} />
        <div className="cloud" style={{ '--top': '26%', '--w': '220px', '--o': 0.25, '--d': '48s' }} />
        <div className="cloud" style={{ '--top': '44%', '--w': '360px', '--o': 0.32, '--d': '72s' }} />
        <div className="cloud" style={{ '--top': '64%', '--w': '260px', '--o': 0.22, '--d': '58s' }} />
      </div>

      <div className="absolute inset-0">
        {mediaType === 'image' ? (
          <img
            src={mediaUrl}
            alt="Hero"
            className="h-full w-full object-cover object-center"
            loading="eager"
          />
        ) : (
          <video
            className="h-full w-full object-cover object-center"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            aria-label="Hero video"
            onError={() => setVideoFailed(true)}
          >
            <source src={mediaUrl} type="video/mp4" />
          </video>
        )}
      </div>

      <div className="relative mx-auto flex min-h-[100svh] w-full max-w-6xl flex-col justify-center px-4 py-24 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
          className="glass max-w-2xl rounded-[28px] p-7 shadow-glass sm:p-9"
        >
          <div className="flex flex-wrap items-center gap-2">
            {tag.map((t) => (
              <span
                key={t}
                className="rounded-full bg-white/50 px-3 py-1 text-xs font-black tracking-wide text-slate-700 dark:bg-white/10 dark:text-slate-200"
              >
                {t}
              </span>
            ))}
          </div>

          <h1 className="mt-6 text-4xl font-black leading-[1.05] tracking-tight text-slate-900 dark:text-slate-100 sm:text-6xl">
            {BRAND.tagline}
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
            Adoption with heart. Premium care guidance. A companion that feels like family <br/>— from day one. And premium approach to meaningful adoption.
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              as={Link}
              to="/birds"
              onMouseEnter={() => playChirp({ intensity: 0.55 })}
              className="w-full justify-center sm:w-auto"
            >
              Adopt Me
            </Button>
            <Button
              as={Link}
              to="/care-guide"
              variant="ghost"
              onMouseEnter={() => playChirp({ intensity: 0.35 })}
              className="w-full justify-center border-2 border-sky-500 bg-transparent hover:border-sky-600 hover:bg-sky-500/10 dark:border-sky-400 dark:hover:border-sky-300 dark:hover:bg-sky-400/10 sm:w-auto"
            >
              Care Guide
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
