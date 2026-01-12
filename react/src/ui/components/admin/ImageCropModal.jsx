import { useEffect, useRef, useState } from 'react'

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

export default function ImageCropModal({
  file,
  aspect = 4 / 3,
  outputWidth = 1200,
  outputHeight = 900,
  onCancel,
  onConfirm,
}) {
  const frameRef = useRef(null)
  const imgRef = useRef(null)
  const srcRef = useRef('')
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [drag, setDrag] = useState(null)
  const [src, setSrc] = useState('')

  useEffect(() => {
    setZoom(1)
    setOffset({ x: 0, y: 0 })
    setDrag(null)
  }, [file])

  useEffect(() => {
    const u = file ? URL.createObjectURL(file) : ''
    srcRef.current = u
    setSrc(u)
  }, [file])

  const cleanupSrc = () => {
    const u = srcRef.current
    if (!u) return
    URL.revokeObjectURL(u)
    srcRef.current = ''
  }

  const handleCancel = () => {
    cleanupSrc()
    onCancel()
  }

  const handleConfirm = (blob) => {
    cleanupSrc()
    onConfirm(blob)
  }

  const applyZoomCentered = (nextValue) => {
    const nextZoom = clamp(Number(nextValue) || 1, 1, 3)
    const g = getGeometry()
    if (!g) {
      setZoom(nextZoom)
      return
    }

    const ix = clamp((g.frameW / 2 - g.left) / g.scale, 0, g.iw)
    const iy = clamp((g.frameH / 2 - g.top) / g.scale, 0, g.ih)

    const nextScale = g.coverScale * nextZoom
    const nextDisplayW = g.iw * nextScale
    const nextDisplayH = g.ih * nextScale

    const baseLeft = (g.frameW - nextDisplayW) / 2
    const baseTop = (g.frameH - nextDisplayH) / 2

    const maxOffsetX = Math.max(0, (nextDisplayW - g.frameW) / 2)
    const maxOffsetY = Math.max(0, (nextDisplayH - g.frameH) / 2)

    const targetLeft = g.frameW / 2 - ix * nextScale
    const targetTop = g.frameH / 2 - iy * nextScale

    const ox = clamp(targetLeft - baseLeft, -maxOffsetX, maxOffsetX)
    const oy = clamp(targetTop - baseTop, -maxOffsetY, maxOffsetY)

    setOffset({ x: ox, y: oy })
    setZoom(nextZoom)
  }

  const getGeometry = () => {
    const frame = frameRef.current
    const img = imgRef.current
    if (!frame || !img || !img.naturalWidth || !img.naturalHeight) return null

    const rect = frame.getBoundingClientRect()
    const frameW = rect.width
    const frameH = rect.height
    const iw = img.naturalWidth
    const ih = img.naturalHeight

    const coverScale = Math.max(frameW / iw, frameH / ih)
    const scale = coverScale * zoom
    const displayW = iw * scale
    const displayH = ih * scale

    const maxOffsetX = Math.max(0, (displayW - frameW) / 2)
    const maxOffsetY = Math.max(0, (displayH - frameH) / 2)
    const ox = clamp(offset.x, -maxOffsetX, maxOffsetX)
    const oy = clamp(offset.y, -maxOffsetY, maxOffsetY)

    const left = (frameW - displayW) / 2 + ox
    const top = (frameH - displayH) / 2 + oy

    return { frameW, frameH, iw, ih, coverScale, scale, displayW, displayH, left, top, ox, oy }
  }

  const geometry = getGeometry()

  useEffect(() => {
    if (!geometry) return
    const eps = 0.5
    if (Math.abs(geometry.ox - offset.x) < eps && Math.abs(geometry.oy - offset.y) < eps) return
    setOffset({ x: geometry.ox, y: geometry.oy })
  }, [geometry, offset.x, offset.y])

  const onPointerDown = (e) => {
    e.preventDefault()
    const el = frameRef.current
    if (!el) return
    el.setPointerCapture?.(e.pointerId)
    setDrag({ startX: e.clientX, startY: e.clientY, baseX: offset.x, baseY: offset.y, pid: e.pointerId })
  }

  const onPointerMove = (e) => {
    if (!drag) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    setOffset({ x: drag.baseX + dx, y: drag.baseY + dy })
  }

  const onPointerUp = (e) => {
    if (!drag) return
    const el = frameRef.current
    el?.releasePointerCapture?.(e.pointerId)
    setDrag(null)
  }

  const onWheel = (e) => {
    e.preventDefault()
    const dir = e.deltaY < 0 ? 1 : -1
    applyZoomCentered(zoom + dir * 0.08)
  }

  const onApply = async () => {
    const img = imgRef.current
    const frame = frameRef.current
    if (!img || !frame) return
    const g = getGeometry()
    if (!g) return

    const sx = clamp((-g.left) / g.scale, 0, g.iw)
    const sy = clamp((-g.top) / g.scale, 0, g.ih)
    const sw = clamp(g.frameW / g.scale, 1, g.iw)
    const sh = clamp(g.frameH / g.scale, 1, g.ih)

    const canvas = document.createElement('canvas')
    canvas.width = outputWidth
    canvas.height = outputHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outputWidth, outputHeight)

    const blob = await new Promise((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9)
    })
    if (!blob) return
    handleConfirm(blob)
  }

  const frameClass =
    aspect >= 1
      ? 'relative w-full max-w-[720px] overflow-hidden rounded-3xl bg-black/30'
      : 'relative h-[50svh] max-h-[480px] overflow-hidden rounded-3xl bg-black/30 sm:h-[60svh] sm:max-h-[520px]'

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
      <div className="glass w-full max-w-5xl rounded-[28px] p-5 shadow-glass sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="text-sm font-black text-slate-900 dark:text-slate-100">Crop Image</div>
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-xl bg-white/40 px-3 py-2 text-xs font-black text-slate-900 transition hover:bg-white/50 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15"
          >
            Close
          </button>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className={frameClass}>
            <div
              ref={frameRef}
              className="relative w-full touch-none"
              style={{ aspectRatio: `${aspect}` }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onWheel={onWheel}
            >
              {src && (
                <img
                  ref={imgRef}
                  src={src}
                  alt="Crop"
                  draggable={false}
                  className="absolute left-0 top-0 select-none"
                  style={
                    geometry
                      ? {
                          width: `${geometry.displayW}px`,
                          height: `${geometry.displayH}px`,
                          transform: `translate3d(${geometry.left}px, ${geometry.top}px, 0)`,
                        }
                      : { width: '100%', height: '100%', objectFit: 'cover' }
                  }
                />
              )}
              <div className="pointer-events-none absolute inset-0">
                <div className="absolute left-1/3 top-0 h-full w-px bg-white/25" />
                <div className="absolute left-2/3 top-0 h-full w-px bg-white/25" />
                <div className="absolute top-1/3 left-0 h-px w-full bg-white/25" />
                <div className="absolute top-2/3 left-0 h-px w-full bg-white/25" />
              </div>
              <div className="pointer-events-none absolute inset-0 ring-2 ring-white/60" />
            </div>
          </div>

          <div className="grid content-start gap-4">
            <div className="rounded-3xl bg-white/40 p-4 text-sm text-slate-700 dark:bg-white/10 dark:text-slate-200">
              Output: {outputWidth}×{outputHeight}
            </div>

            <div className="rounded-3xl bg-white/40 p-4 dark:bg-white/10">
              <div className="text-xs font-black text-slate-900 dark:text-slate-100">Zoom</div>
              <input
                type="range"
                min={1}
                max={3}
                step={0.01}
                value={zoom}
                onChange={(e) => applyZoomCentered(e.target.value)}
                className="mt-3 w-full"
              />
              <div className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                Drag image to reposition
              </div>
            </div>

            <button
              type="button"
              onClick={onApply}
              className="inline-flex w-full items-center justify-center rounded-xl bg-sky-500 px-4 py-3 text-sm font-black tracking-wide text-white transition hover:bg-sky-600"
            >
              Apply Crop
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
