'use client'
import { useEffect, useRef } from 'react'

const random = (i: number, n: number) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x) }
const GRAINS = Array.from({ length: 30 }, (_, i) => ({ x: random(i, 1), y: random(i, 2), size: 4 + random(i, 3) * 9, speed: .035 + random(i, 4) * .05, phase: random(i, 5) * 6.28, sway: 8 + random(i, 6) * 18 }))

/** 금빛 먼지. 초당 30장 이하로 그리고, 안 보이거나 멈춤 상태면 쉬게 한다. */
export default function Dust({ active, className = '' }: { active: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current, pen = canvas?.getContext('2d')
    if (!canvas || !pen || !active) return
    const grain = document.createElement('canvas')
    grain.width = grain.height = 32
    const ink = grain.getContext('2d')!
    const glow = ink.createRadialGradient(16, 16, 0, 16, 16, 16)
    glow.addColorStop(0, '#ffe7b0'); glow.addColorStop(.35, '#e0bd82aa'); glow.addColorStop(1, '#e0bd8200')
    ink.fillStyle = glow; ink.fillRect(0, 0, 32, 32)
    let frame = 0, last = 0, width = 0, height = 0, shown = true
    const size = () => {
      const box = canvas.getBoundingClientRect(), ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = box.width; height = box.height
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio)
      pen.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    const draw = (now: number) => {
      frame = shown && !document.hidden ? requestAnimationFrame(draw) : 0
      if (now - last < 32) return
      last = now
      const t = now / 1000
      pen.clearRect(0, 0, width, height)
      for (const g of GRAINS) {
        const y = (((g.y - t * g.speed) % 1) + 1) % 1
        const alpha = Math.sin(Math.PI * y) * (.34 + .3 * Math.sin(t * 1.4 + g.phase))
        if (alpha <= 0) continue
        pen.globalAlpha = alpha
        pen.drawImage(grain, g.x * width + Math.sin(t * .6 + g.phase) * g.sway - g.size / 2, y * height, g.size, g.size)
      }
    }
    const wake = () => { if (!frame && shown && !document.hidden) frame = requestAnimationFrame(draw) }
    const resize = new ResizeObserver(size)
    const view = new IntersectionObserver(([entry]) => { shown = entry.isIntersecting; wake() })
    resize.observe(canvas); view.observe(canvas)
    document.addEventListener('visibilitychange', wake)
    size(); wake()
    return () => { cancelAnimationFrame(frame); resize.disconnect(); view.disconnect(); document.removeEventListener('visibilitychange', wake) }
  }, [active])
  return <canvas ref={ref} aria-hidden="true" className={`mo-dust ${className}`} />
}
