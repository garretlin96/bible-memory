import { useEffect, useRef } from 'react'

interface Props {
  active: boolean
}

// Bible-themed breads, wafers, crackers, and pastries
const MANNA_PIECES = [
  '🍞', // bread loaf
  '🥐', // croissant
  '🥖', // baguette
  '🫓', // flatbread
  '🥨', // pretzel
  '🧇', // waffle
  '🍪', // cookie / wafer
  '🥯', // bagel
  '🧁', // muffin
  '🍩', // donut
  '🥞', // pancakes
  '🍰', // cake slice
]

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  wobble: number
  wobbleSpeed: number
  rotation: number
  rotationSpeed: number
  glyph: string
  size: number
  opacity: number
}

function makeParticle(canvasWidth: number): Particle {
  return {
    x: Math.random() * canvasWidth,
    y: -30 - Math.random() * 60,
    vy: 1.2 + Math.random() * 2.2,
    vx: (Math.random() - 0.5) * 0.8,
    wobble: Math.random() * Math.PI * 2,
    wobbleSpeed: 0.012 + Math.random() * 0.02,
    rotation: Math.random() * 360,
    rotationSpeed: (Math.random() - 0.5) * 3,
    glyph: MANNA_PIECES[Math.floor(Math.random() * MANNA_PIECES.length)],
    size: 18 + Math.floor(Math.random() * 16),  // 18–34px — big enough to read as food
    opacity: 0.8 + Math.random() * 0.2,
  }
}

export default function MannaCelebration({ active }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const activeRef = useRef(active)
  const particlesRef = useRef<Particle[]>([])
  const frameRef = useRef<number | null>(null)
  const spawnTickRef = useRef(0)

  useEffect(() => {
    activeRef.current = active
  }, [active])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resize = () => {
      canvas.width = canvas.offsetWidth
      canvas.height = canvas.offsetHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const SPAWN_INTERVAL = 4   // frames between spawns
    const MAX_PARTICLES = 80

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // Spawn new particles while active
      spawnTickRef.current++
      if (
        activeRef.current &&
        spawnTickRef.current % SPAWN_INTERVAL === 0 &&
        particlesRef.current.length < MAX_PARTICLES
      ) {
        // Spawn 1–2 at a time for a denser shower feel
        particlesRef.current.push(makeParticle(canvas.width))
        if (Math.random() > 0.5) particlesRef.current.push(makeParticle(canvas.width))
      }

      // Update + draw each particle
      particlesRef.current = particlesRef.current.filter(p => {
        p.y += p.vy
        p.wobble += p.wobbleSpeed
        p.x += p.vx + Math.sin(p.wobble) * 0.5
        p.rotation += p.rotationSpeed

        if (p.y > canvas.height + 40) return false

        // Fade in near top, fade out near bottom
        const fadeIn = Math.min(1, p.y / 80)
        const fadeOut = p.y > canvas.height * 0.78
          ? Math.max(0, 1 - (p.y - canvas.height * 0.78) / (canvas.height * 0.22))
          : 1

        ctx.save()
        ctx.globalAlpha = p.opacity * fadeIn * fadeOut
        ctx.translate(p.x, p.y)
        ctx.rotate((p.rotation * Math.PI) / 180)
        ctx.font = `${p.size}px serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(p.glyph, 0, 0)
        ctx.restore()

        return true
      })

      frameRef.current = requestAnimationFrame(draw)
    }

    frameRef.current = requestAnimationFrame(draw)

    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 10,
      }}
    />
  )
}