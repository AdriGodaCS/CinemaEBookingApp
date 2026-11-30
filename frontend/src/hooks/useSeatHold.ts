import { useEffect, useState } from 'react'
import { loadHold } from '@/services/HoldTimer'

export function formatRemaining(ms: number): string {
  const total = Math.ceil(ms / 1000)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function useSeatHold(showId: number | undefined) {
  const [now, setNow] = useState<number>(() => Date.now())
  const expiresAt = showId === undefined ? null : loadHold(showId)

  useEffect(() => {
    if (expiresAt === null) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [expiresAt])

  if (expiresAt === null) return { hasHold: false, expired: false, remainingMs: 0 }

  const remainingMs = Math.max(0, expiresAt - now)
  return { hasHold: true, expired: remainingMs === 0, remainingMs }
}