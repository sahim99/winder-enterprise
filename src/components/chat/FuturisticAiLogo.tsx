'use client'

import { useId } from 'react'
import { cn } from '@/lib/utils'

interface FuturisticAiLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg'
  active?: boolean
  className?: string
}

export function FuturisticAiLogo({
  size = 'md',
  active = false,
  className,
}: FuturisticAiLogoProps) {
  const gradId = useId()
  const dims =
    size === 'xs'
      ? 'h-6 w-6'
      : size === 'sm'
      ? 'h-9 w-9'
      : size === 'md'
      ? 'h-10 w-10'
      : 'h-12 w-12'

  const iconDims =
    size === 'xs'
      ? 'h-3.5 w-3.5'
      : size === 'sm'
      ? 'h-4.5 w-4.5'
      : size === 'md'
      ? 'h-5 w-5'
      : 'h-6 w-6'

  return (
    <div
      className={cn(
        'relative inline-flex items-center justify-center rounded-full select-none shrink-0',
        dims,
        className
      )}
    >
      {/* Ambient Outer Neon Aura */}
      <span
        className={cn(
          'absolute -inset-0.5 rounded-full blur-[6px] transition-opacity duration-500',
          'bg-[conic-gradient(from_0deg,#10b981,#06b6d4,#f59e0b,#10b981)]',
          active ? 'opacity-90' : 'opacity-65 group-hover:opacity-95'
        )}
      />

      {/* Rotating Holographic Ring */}
      <span
        className={cn(
          'absolute inset-0 rounded-full p-[1.5px] animate-[spin_6s_linear_infinite]',
          'bg-[conic-gradient(from_90deg,#34d399_0%,#22d3ee_35%,#fbbf24_65%,#34d399_100%)]'
        )}
      >
        <span className="block h-full w-full rounded-full bg-zinc-950" />
      </span>

      {/* Deep Obsidian Core */}
      <span className="relative z-10 flex h-[calc(100%-3px)] w-[calc(100%-3px)] items-center justify-center rounded-full bg-[radial-gradient(circle_at_30%_25%,#1e293b,#09090b_75%)] shadow-inner overflow-hidden">
        {/* Subtle top-left glass specular highlight */}
        <span className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 h-1/2 w-3/4 rounded-full bg-gradient-to-b from-white/20 to-transparent blur-[1px]" />

        {/* Futuristic Neural Core SVG */}
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={cn('relative z-10', iconDims)}
        >
          <defs>
            <linearGradient id={gradId} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6ee7b7" />
              <stop offset="50%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#fcd34d" />
            </linearGradient>
          </defs>

          {/* Outer Orbital Arc */}
          <ellipse
            cx="16"
            cy="16"
            rx="11.5"
            ry="5.2"
            transform="rotate(-32 16 16)"
            stroke={`url(#${gradId})`}
            strokeWidth="1.25"
            strokeOpacity="0.65"
          />

          {/* Counter Orbital Arc */}
          <ellipse
            cx="16"
            cy="16"
            rx="11.5"
            ry="5.2"
            transform="rotate(32 16 16)"
            stroke={`url(#${gradId})`}
            strokeWidth="1.25"
            strokeOpacity="0.35"
          />

          {/* 4-Point AI Quantum Star */}
          <path
            d="M16 4.5C16.85 11.15 20.85 15.15 27.5 16C20.85 16.85 16.85 20.85 16 27.5C15.15 20.85 11.15 16.85 4.5 16C11.15 15.15 15.15 11.15 16 4.5Z"
            fill={`url(#${gradId})`}
          />

          {/* Inner Luminous Singularity */}
          <circle cx="16" cy="16" r="2.1" fill="#ffffff" />
        </svg>
      </span>
    </div>
  )
}
