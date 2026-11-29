// Identifies who holds a seat lock: a random per-browser-session guest id, plus the customer id once logged in.
export interface SeatOwner {
  customerId?: number
  guestId: string
}

const GUEST_KEY = 'guestId'

function getGuestId(): string {
  try {
    const existing = sessionStorage.getItem(GUEST_KEY)
    if (existing) return existing
    const created = crypto.randomUUID()
    sessionStorage.setItem(GUEST_KEY, created)
    return created
  } catch {
    // storage unavailable: fall back to an id that lasts until the page reloads
    return fallbackId
  }
}

const fallbackId = crypto.randomUUID()

export function getSeatOwner(customerId?: number): SeatOwner {
  return { customerId, guestId: getGuestId() }
}

export function isOwnLock(
  lock: { customerId?: number | null; guestId?: string | null },
  owner: SeatOwner,
): boolean {
  if (lock.guestId && lock.guestId === owner.guestId) return true
  return owner.customerId !== undefined && lock.customerId === owner.customerId
}