const KEY = 'seatHoldExpiry'

interface StoredHold {
  showId: number
  expiresAt: number // epoch milliseconds
}

export function saveHold(showId: number, expiresAt: number): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ showId, expiresAt } satisfies StoredHold))
  } catch {
    // storage unavailable: the countdown is skipped, the server still enforces expiry
  }
}

export function loadHold(showId: number): number | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const stored = JSON.parse(raw) as StoredHold
    return stored.showId === showId ? stored.expiresAt : null
  } catch {
    return null
  }
}

export function clearHold(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // nothing to clear
  }
}