let audioContext

function ensureAudioContext() {
  if (audioContext) return audioContext
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  audioContext = new Ctx()
  return audioContext
}

export function playChirp({ intensity = 0.6 } = {}) {
  const ctx = ensureAudioContext()
  if (!ctx) return

  const now = ctx.currentTime
  const duration = 0.14
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(1100, now)
  osc.frequency.exponentialRampToValueAtTime(1900, now + duration * 0.55)
  osc.frequency.exponentialRampToValueAtTime(1300, now + duration)

  const peak = Math.max(0.02, Math.min(0.12, intensity * 0.1))
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(peak, now + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + duration + 0.02)
}

