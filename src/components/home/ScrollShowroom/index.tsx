'use client'

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Html, Preload, Text } from '@react-three/drei'
import { useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import * as THREE from 'three'
import { ChevronLeft, ChevronRight, ArrowRight, Package, Sparkles } from 'lucide-react'
import type { Product } from '@/types/supabase'
import { formatPrice } from '@/lib/utils'
import { VirtualShowroomPanel } from '../VirtualShowroomPanel'

interface ShowroomProps {
  fashion: Product[]
  furniture: Product[]
  electronics: Product[]
  essentials: Product[]
}

interface ZoneConfig {
  id: string
  title: string
  subtitle: string
  wingZ: number
  camZ: number
  catalogHref: string
  propKind: 'living' | 'bedroom' | 'dining' | 'appliance'
  products: Product[]
}

// Wide arc spacing so all 4 exhibition cards sit side-by-side cleanly
const ARC_SLOTS: Array<[number, number]> = [
  [-4.65, 0.35],
  [-1.55, -1.15],
  [1.55, -1.15],
  [4.65, 0.35],
]

const APPLIANCE_PORTALS = [
  { name: 'Televisions', desc: '4K Smart & OLED Displays', slug: 'televisions' },
  { name: 'Refrigerators', desc: 'Frost-Free & Double Door', slug: 'refrigerators' },
  { name: 'Air Conditioners', desc: 'Inverter Split Climate', slug: 'air-conditioners' },
  { name: 'Washing Machines', desc: 'Front & Top Load Care', slug: 'washing-machines' },
]

// ─── Architectural Props (Clean low-poly silhouettes atop plinths) ────────────

function SculptureProp({ kind, index }: { kind: ZoneConfig['propKind']; index: number }) {
  const accent = index % 2 === 0 ? '#343E2C' : '#795D48'

  if (kind === 'living') {
    return (
      <group position={[0, 0.32, 0]}>
        <mesh position={[0, 0.1, 0]}>
          <boxGeometry args={[0.92, 0.18, 0.48]} />
          <meshStandardMaterial color={accent} roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.25, -0.17]}>
          <boxGeometry args={[0.92, 0.22, 0.12]} />
          <meshStandardMaterial color={accent} roughness={0.75} />
        </mesh>
        <mesh position={[-0.39, 0.19, 0.02]}>
          <boxGeometry args={[0.12, 0.18, 0.44]} />
          <meshStandardMaterial color="#D5B98C" roughness={0.5} metalness={0.2} />
        </mesh>
        <mesh position={[0.39, 0.19, 0.02]}>
          <boxGeometry args={[0.12, 0.18, 0.44]} />
          <meshStandardMaterial color="#D5B98C" roughness={0.5} metalness={0.2} />
        </mesh>
      </group>
    )
  }

  if (kind === 'bedroom') {
    return (
      <group position={[0, 0.32, 0]}>
        <mesh position={[0, 0.09, 0.04]}>
          <boxGeometry args={[0.96, 0.16, 0.72]} />
          <meshStandardMaterial color="#F7F5F0" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.26, -0.29]}>
          <boxGeometry args={[1.0, 0.42, 0.08]} />
          <meshStandardMaterial color="#795D48" roughness={0.6} />
        </mesh>
        <mesh position={[-0.24, 0.2, -0.17]}>
          <boxGeometry args={[0.32, 0.07, 0.18]} />
          <meshStandardMaterial color={accent} roughness={0.85} />
        </mesh>
        <mesh position={[0.24, 0.2, -0.17]}>
          <boxGeometry args={[0.32, 0.07, 0.18]} />
          <meshStandardMaterial color={accent} roughness={0.85} />
        </mesh>
      </group>
    )
  }

  if (kind === 'dining') {
    return (
      <group position={[0, 0.32, 0]}>
        <mesh position={[0, 0.28, 0]}>
          <cylinderGeometry args={[0.52, 0.52, 0.05, 28]} />
          <meshStandardMaterial color="#EFECE6" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.13, 0.2, 0.28, 20]} />
          <meshStandardMaterial color="#795D48" roughness={0.6} />
        </mesh>
      </group>
    )
  }

  return (
    <group position={[0, 0.32, 0]}>
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[0.92, 0.5, 0.05]} />
        <meshStandardMaterial color="#181B16" roughness={0.2} metalness={0.6} />
      </mesh>
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[0.36, 0.04, 0.2]} />
        <meshStandardMaterial color="#D5B98C" roughness={0.35} metalness={0.8} />
      </mesh>
    </group>
  )
}

// ─── Interactive Showroom Pedestal ────────────────────────────────────────────

function PedestalCard({
  position,
  index,
  propKind,
  showCard,
  product,
  portal,
  onSelectProduct,
  onSelectPortal,
  isDark,
}: {
  position: [number, number, number]
  index: number
  propKind: ZoneConfig['propKind']
  showCard: boolean
  product?: Product
  portal?: (typeof APPLIANCE_PORTALS)[number]
  onSelectProduct?: (p: Product) => void
  onSelectPortal?: (slug: string) => void
  isDark: boolean
}) {
  const [hovered, setHovered] = useState(false)
  const ringRef = useRef<THREE.Mesh>(null)

  useFrame((_, delta) => {
    if (ringRef.current) {
      const target = hovered ? 1.12 : 1.0
      const next = THREE.MathUtils.damp(ringRef.current.scale.x, target, 10, delta)
      ringRef.current.scale.setScalar(next)
    }
  })

  const title = product ? product.name : portal?.name || 'Showroom Piece'
  const subtitle = product
    ? product.categories?.name || 'Curated Piece'
    : portal?.desc || 'Smart Appliances'
  const priceLabel = product ? formatPrice(product.price) : 'Explore →'
  const imgUrl = product?.images?.[0] || null

  const handleActivate = () => {
    if (product && onSelectProduct) onSelectProduct(product)
    else if (portal && onSelectPortal) onSelectPortal(portal.slug)
  }

  return (
    <group
      position={position}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
      onClick={(e) => {
        e.stopPropagation()
        handleActivate()
      }}
    >
      {/* Plinth Base */}
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.84, 0.9, 0.3, 36]} />
        <meshStandardMaterial color={isDark ? '#262B22' : '#EDE8DF'} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.305, 0]}>
        <cylinderGeometry args={[0.85, 0.85, 0.02, 36]} />
        <meshStandardMaterial color="#D5B98C" roughness={0.3} metalness={0.8} />
      </mesh>

      {/* Floor Champagne Selection Halo */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <ringGeometry args={[0.98, 1.08, 40]} />
        <meshBasicMaterial color="#D5B98C" transparent opacity={hovered ? 0.9 : 0.25} />
      </mesh>

      {/* Procedural 3D Silhouette Accent cleanly beneath placard */}
      <SculptureProp kind={propKind} index={index} />

      {/* Product Exhibition Placard (Elevated above sculpture silhouette) */}
      {showCard && (
        <Html position={[0, 2.05, 0]} center distanceFactor={7.6} zIndexRange={[20, 0]}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              handleActivate()
            }}
            style={{
              width: '196px',
              textAlign: 'left',
              background: isDark ? 'rgba(28, 32, 24, 0.97)' : 'rgba(255, 255, 255, 0.97)',
              color: isDark ? '#F4F1EA' : '#20231E',
              borderRadius: '16px',
              overflow: 'hidden',
              border: hovered
                ? '1.5px solid #D5B98C'
                : isDark
                ? '1px solid rgba(244,241,234,0.14)'
                : '1px solid rgba(32,35,30,0.1)',
              boxShadow: hovered
                ? '0 16px 34px rgba(32,35,30,0.24)'
                : '0 8px 22px rgba(32,35,30,0.14)',
              transform: hovered ? 'translateY(-4px) scale(1.03)' : 'translateY(0) scale(1)',
              transition: 'transform 200ms cubic-bezier(0.23, 1, 0.32, 1), border-color 180ms ease, box-shadow 200ms ease',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            {product ? (
              <div
                style={{
                  height: '122px',
                  width: '100%',
                  background: isDark ? '#252A20' : '#EDE8DF',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {imgUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imgUrl}
                    alt={title}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                ) : (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '5px',
                      color: isDark ? '#A8A396' : '#626056',
                      fontSize: '11px',
                    }}
                  >
                    <Package size={22} strokeWidth={1.5} />
                    <span>{subtitle}</span>
                  </div>
                )}
              </div>
            ) : (
              <div
                style={{
                  height: '86px',
                  width: '100%',
                  background: 'linear-gradient(135deg, #343E2C 0%, #4E5B43 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#D5B98C',
                }}
              >
                <Sparkles size={24} strokeWidth={1.6} />
              </div>
            )}

            <div style={{ padding: '11px 12px' }}>
              <p
                style={{
                  margin: 0,
                  fontSize: '9px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.14em',
                  color: isDark ? '#D5B98C' : '#795D48',
                  fontWeight: 600,
                }}
              >
                {subtitle}
              </p>
              <p
                style={{
                  margin: '2px 0 6px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  lineHeight: 1.25,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {title}
              </p>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '13.5px', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                  {priceLabel}
                </span>
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 600,
                    padding: '3px 9px',
                    borderRadius: '999px',
                    background: '#343E2C',
                    color: '#F7F5F0',
                  }}
                >
                  Inspect
                </span>
              </div>
            </div>
          </button>
        </Html>
      )}
    </group>
  )
}

// ─── Architectural Portal Archway (Raised cleanly above exhibition cards) ─────

function GalleryArchway({ z, isDark }: { z: number; isDark: boolean }) {
  const pillarColor = isDark ? '#252A20' : '#EFECE6'
  return (
    <group position={[0, 0, z]}>
      <mesh position={[-6.8, 3.2, 0]}>
        <boxGeometry args={[0.65, 6.4, 0.8]} />
        <meshStandardMaterial color={pillarColor} roughness={0.75} />
      </mesh>
      <mesh position={[6.8, 3.2, 0]}>
        <boxGeometry args={[0.65, 6.4, 0.8]} />
        <meshStandardMaterial color={pillarColor} roughness={0.75} />
      </mesh>
      <mesh position={[0, 6.2, 0]}>
        <boxGeometry args={[14.3, 0.45, 0.9]} />
        <meshStandardMaterial color="#795D48" roughness={0.65} />
      </mesh>
      <mesh position={[0, 5.95, 0]}>
        <boxGeometry args={[13.6, 0.05, 0.94]} />
        <meshStandardMaterial color="#D5B98C" roughness={0.3} metalness={0.8} />
      </mesh>
    </group>
  )
}

// ─── Full 3D Architectural Gallery Scene (Zero jitter damping) ────────────────

function GalleryScene({
  zones,
  activeZoneIdx,
  targetCamZ,
  onSelectProduct,
  onSelectPortal,
  isDark,
}: {
  zones: ZoneConfig[]
  activeZoneIdx: number
  targetCamZ: React.MutableRefObject<number>
  onSelectProduct: (p: Product) => void
  onSelectPortal: (slug: string) => void
  isDark: boolean
}) {
  const lookTarget = useRef(new THREE.Vector3(0, 1.75, -1))

  useFrame(({ camera, pointer }, delta) => {
    const dt = Math.min(delta, 0.05)
    // Glide smoothly toward targetCamZ with critically damped feel (no spring overshoot/vibration)
    camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ.current, 6.5, dt)

    // Subtle, heavily damped horizontal parallax only; Y locked to eliminate vertical micro-jitter
    const subtleX = pointer.x * 0.42
    camera.position.x = THREE.MathUtils.damp(camera.position.x, subtleX, 3.5, dt)
    camera.position.y = 2.05

    lookTarget.current.set(0, 1.75, camera.position.z - 9.0)
    camera.lookAt(lookTarget.current)
  })

  const bgColor = isDark ? '#141712' : '#EAE4D8'

  return (
    <>
      <color attach="background" args={[bgColor]} />
      <fog attach="fog" args={[bgColor, 18, 46]} />

      <ambientLight intensity={isDark ? 0.65 : 0.95} color="#FFFDF7" />
      <hemisphereLight args={['#FFFDF7', isDark ? '#1B1F17' : '#C7BFA9', 0.85]} />
      <directionalLight position={[6, 12, 8]} intensity={1.15} color="#FFF8EA" />

      {/* Continuous Gallery Limestone Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -28]}>
        <planeGeometry args={[28, 120]} />
        <meshStandardMaterial color={isDark ? '#1B1F17' : '#DFD8CA'} roughness={0.85} />
      </mesh>

      {/* Deep Olive Center Gallery Runner */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -28]}>
        <planeGeometry args={[3.2, 110]} />
        <meshStandardMaterial color={isDark ? '#273021' : '#343E2C'} roughness={0.92} />
      </mesh>

      {/* Brass Trim Inlays */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.63, 0.006, -28]}>
        <planeGeometry args={[0.05, 110]} />
        <meshStandardMaterial color="#D5B98C" roughness={0.3} metalness={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.63, 0.006, -28]}>
        <planeGeometry args={[0.05, 110]} />
        <meshStandardMaterial color="#D5B98C" roughness={0.3} metalness={0.8} />
      </mesh>

      {[-10, -30, -50, -70].map((z) => (
        <GalleryArchway key={z} z={z} isDark={isDark} />
      ))}

      {/* 4 Curated Exhibition Wings */}
      {zones.map((zone, zoneIdx) => {
        const isCurrent = zoneIdx === activeZoneIdx
        const validProducts = zone.products.slice(0, 4)
        const showAppliancePortals = zone.propKind === 'appliance' && validProducts.length === 0

        return (
          <group key={zone.id} position={[0, 0, zone.wingZ]}>
            <pointLight position={[0, 5.5, -1]} intensity={14} distance={18} color="#FFF6E5" />

            {/* High Overhead Architectural Sign — completely clear above the cards */}
            <Text
              position={[0, 4.7, -4.5]}
              fontSize={0.58}
              color={isDark ? '#F4F1EA' : '#20231E'}
              anchorX="center"
              anchorY="middle"
              letterSpacing={0.14}
            >
              {zone.title.toUpperCase()}
            </Text>
            <Text
              position={[0, 4.15, -4.5]}
              fontSize={0.22}
              color={isDark ? '#D5B98C' : '#795D48'}
              anchorX="center"
              anchorY="middle"
              letterSpacing={0.08}
            >
              {zone.subtitle}
            </Text>

            {showAppliancePortals
              ? APPLIANCE_PORTALS.map((portal, i) => {
                  const [px, pz] = ARC_SLOTS[i]
                  return (
                    <PedestalCard
                      key={portal.slug}
                      position={[px, 0, pz]}
                      index={i}
                      propKind="appliance"
                      showCard={isCurrent}
                      portal={portal}
                      onSelectPortal={onSelectPortal}
                      isDark={isDark}
                    />
                  )
                })
              : validProducts.map((product, i) => {
                  const [px, pz] = ARC_SLOTS[i] || [0, 0]
                  return (
                    <PedestalCard
                      key={product.id}
                      position={[px, 0, pz]}
                      index={i}
                      propKind={zone.propKind}
                      showCard={isCurrent}
                      product={product}
                      onSelectProduct={onSelectProduct}
                      isDark={isDark}
                    />
                  )
                })}
          </group>
        )
      })}
    </>
  )
}

// ─── Main Desktop Architectural 3D Showroom Component ─────────────────────────

export default function ScrollShowroom({
  fashion,
  furniture,
  electronics,
  essentials,
}: ShowroomProps) {
  const router = useRouter()
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'

  const zones: ZoneConfig[] = useMemo(
    () => [
      {
        id: 'living',
        title: 'Living Room Lounge',
        subtitle: 'Teak Sofas, Bouclé Chairs & Accent Tables',
        wingZ: 0,
        camZ: 8.2,
        catalogHref: '/products?room=living-room',
        propKind: 'living',
        products: fashion,
      },
      {
        id: 'bedroom',
        title: 'Bedroom Sanctuary',
        subtitle: 'Platform Beds & Double Wardrobes',
        wingZ: -20,
        camZ: -11.8,
        catalogHref: '/products?room=bedroom',
        propKind: 'bedroom',
        products: furniture,
      },
      {
        id: 'dining',
        title: 'Dining & Home Office',
        subtitle: 'Solid Walnut Tables & Ergonomic Seating',
        wingZ: -40,
        camZ: -31.8,
        catalogHref: '/products?room=dining-room',
        propKind: 'dining',
        products: essentials,
      },
      {
        id: 'appliances',
        title: 'Smart Home Appliances',
        subtitle: '4K TVs, Cooling & Laundry Essentials',
        wingZ: -60,
        camZ: -51.8,
        catalogHref: '/products?category=televisions',
        propKind: 'appliance',
        products: electronics,
      },
    ],
    [fashion, furniture, essentials, electronics]
  )

  const [activeZoneIdx, setActiveZoneIdx] = useState(0)
  const activeZoneRef = useRef(0)
  const [selected, setSelected] = useState<Product | null>(null)
  const targetCamZ = useRef(zones[0].camZ)
  const snapTimerRef = useRef<NodeJS.Timeout | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const jumpToZone = (idx: number) => {
    const clamped = Math.max(0, Math.min(zones.length - 1, idx))
    activeZoneRef.current = clamped
    setActiveZoneIdx(clamped)
    targetCamZ.current = zones[clamped].camZ
  }

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()

      // Normalize Windows precision trackpad & mouse wheel deltas and ignore sub-pixel noise
      const rawDelta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY
      if (Math.abs(rawDelta) < 1.5) return
      const clampedDelta = Math.sign(rawDelta) * Math.min(Math.abs(rawDelta), 55)

      const nextZ = THREE.MathUtils.clamp(
        targetCamZ.current - clampedDelta * 0.016,
        zones[zones.length - 1].camZ,
        zones[0].camZ
      )
      targetCamZ.current = nextZ

      let closestIdx = 0
      let minDist = Infinity
      for (let i = 0; i < zones.length; i++) {
        const d = Math.abs(zones[i].camZ - nextZ)
        if (d < minDist) {
          minDist = d
          closestIdx = i
        }
      }

      if (closestIdx !== activeZoneRef.current) {
        activeZoneRef.current = closestIdx
        setActiveZoneIdx(closestIdx)
      }

      // Magnetic settle cleanly onto the nearest gallery wing after trackpad momentum ends
      if (snapTimerRef.current) clearTimeout(snapTimerRef.current)
      snapTimerRef.current = setTimeout(() => {
        targetCamZ.current = zones[activeZoneRef.current].camZ
      }, 260)
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        const next = Math.min(zones.length - 1, activeZoneRef.current + 1)
        activeZoneRef.current = next
        setActiveZoneIdx(next)
        targetCamZ.current = zones[next].camZ
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        const prev = Math.max(0, activeZoneRef.current - 1)
        activeZoneRef.current = prev
        setActiveZoneIdx(prev)
        targetCamZ.current = zones[prev].camZ
      }
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKeyDown)
    return () => {
      el.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKeyDown)
      if (snapTimerRef.current) clearTimeout(snapTimerRef.current)
    }
  }, [zones])

  const activeZone = zones[activeZoneIdx]

  return (
    <div
      ref={containerRef}
      className="relative h-[calc(100dvh-6.25rem)] min-h-[540px] w-full bg-background overflow-hidden select-none overscroll-none"
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 2.05, zones[0].camZ], fov: 50, near: 0.1, far: 90 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <Suspense fallback={null}>
          <GalleryScene
            zones={zones}
            activeZoneIdx={activeZoneIdx}
            targetCamZ={targetCamZ}
            onSelectProduct={(p) => setSelected(p)}
            onSelectPortal={(slug) => router.push(`/products?category=${slug}`)}
            isDark={isDark}
          />
          <Preload all />
        </Suspense>
      </Canvas>

      {/* Top Architectural Zone Navigation Bar */}
      <div className="pointer-events-none absolute top-4 inset-x-0 z-30 flex justify-center px-4">
        <div className="pointer-events-auto inline-flex items-center gap-1.5 p-1.5 rounded-full bg-card/92 backdrop-blur-xl border border-border shadow-lg">
          {zones.map((z, idx) => (
            <button
              key={z.id}
              type="button"
              onClick={() => jumpToZone(idx)}
              className={`btn-press px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                idx === activeZoneIdx
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70'
              }`}
            >
              {idx + 1}. {z.title}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom Controls HUD (Positioned clear of bottom-left corner devtools badge & bottom-right Winder AI) */}
      <div className="pointer-events-none absolute bottom-5 inset-x-0 z-30 px-16 flex items-center justify-center sm:justify-between gap-4">
        <div className="pointer-events-auto hidden sm:flex rounded-2xl bg-card/92 backdrop-blur-xl border border-border px-4 py-2.5 shadow-md items-center gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-walnut dark:text-champagne">
              Wing {activeZoneIdx + 1} of {zones.length}
            </p>
            <p className="text-xs font-semibold text-foreground">{activeZone.title}</p>
          </div>
          <a
            href={activeZone.catalogHref}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-secondary hover:bg-secondary/80 text-[11px] font-semibold text-foreground transition-colors"
          >
            Open Shelf <ArrowRight className="h-3 w-3" />
          </a>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-card/92 backdrop-blur-xl border border-border px-3 py-1.5 shadow-md">
          <button
            type="button"
            disabled={activeZoneIdx === 0}
            onClick={() => jumpToZone(activeZoneIdx - 1)}
            aria-label="Previous showroom wing"
            className="h-8 w-8 rounded-full hover:bg-secondary flex items-center justify-center disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-[11px] font-medium text-muted-foreground px-1">
            Scroll or select wing
          </span>
          <button
            type="button"
            disabled={activeZoneIdx === zones.length - 1}
            onClick={() => jumpToZone(activeZoneIdx + 1)}
            aria-label="Next showroom wing"
            className="h-8 w-8 rounded-full hover:bg-secondary flex items-center justify-center disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="hidden xl:block w-40" aria-hidden="true" />
      </div>

      {/* Product Detail Drawer */}
      {selected && (
        <div className="absolute inset-y-0 right-0 z-50 pointer-events-auto">
          <VirtualShowroomPanel product={selected} onClose={() => setSelected(null)} />
        </div>
      )}
    </div>
  )
}
