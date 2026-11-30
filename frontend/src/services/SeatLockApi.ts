import { backendFacade } from './BackendFacade'
import { seatLabel } from './BookingApi'
import { isOwnLock, type SeatOwner } from './SeatOwner'
import type { SeatMap } from '@/types/show'

interface SeatLockRecord {
  id: number | string
  showId: number
  seatId: number | string
  customerId?: number | null
  guestId?: string | null
  status: string
  expiresAt?: string
}

function toMillis(value?: string): number | null {
  const time = Date.parse(value ?? '')
  return Number.isNaN(time) ? null : time
}

function isExpired(lock: SeatLockRecord): boolean {
  if ((lock.status ?? '').toUpperCase() !== 'LOCKED') return false
  const expires = toMillis(lock.expiresAt)
  return expires !== null && expires <= Date.now()
}

// seatMap is optional: the booking page has one, the payment page does not.
// Seat ids are stored as labels like "A1", so without a seat map the id is used as the label.
async function getMyLocks(showId: number, owner: SeatOwner, seatMap?: SeatMap) {
  const all = ((await backendFacade.getSeatLocksByShowId(showId)) as SeatLockRecord[] | undefined) ?? []
  return all
    .filter((lock) => isOwnLock(lock, owner))
    .map((lock) => ({
      lock,
      label: seatMap
        ? seatLabel(lock.seatId, seatMap.seatsPerRow, seatMap.seatCount)
        : String(lock.seatId).toUpperCase(),
      status: (lock.status ?? '').toUpperCase(),
    }))
}

// The server sets the lock times for temporary holds; the client's values are only a fallback
function createLock(showId: number, owner: SeatOwner, seat: string, status: string) {
  const now = new Date()
  const expires = new Date(now.getTime() + 5 * 60 * 1000)
  return backendFacade.createSeatLock(showId, {
    showId,
    seatId: seat,
    customerId: owner.customerId ?? null,
    guestId: owner.guestId,
    status,
    lockedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  }) as Promise<{ id: number | string; expiresAt?: string }>
}

function deleteLock(id: number | string, owner: SeatOwner) {
  return backendFacade.deleteSeatLock(id, {
    customerId: owner.customerId ?? null,
    guestId: owner.guestId,
  })
}

// Step 1: when the visitor continues (guest or logged in). Holds exactly the selected seats.
// Returns the time (epoch ms) when the earliest hold runs out, or null if it is unknown.
export async function holdSeats(
  showId: number,
  owner: SeatOwner,
  seats: string[],
  seatMap: SeatMap,
): Promise<number | null> {
  const mine = (await getMyLocks(showId, owner, seatMap)).filter(
    (m) => m.status === 'LOCKED' && !isExpired(m.lock),
  )

  // Release holds the visitor no longer wants
  await Promise.all(
    mine.filter((m) => !m.label || !seats.includes(m.label)).map((m) => deleteLock(m.lock.id, owner)),
  )

  // Keep holds for seats that are still selected
  const kept = mine.filter((m) => m.label && seats.includes(m.label))
  const held = new Set(kept.map((m) => m.label))
  const expiries: number[] = kept
    .map((m) => toMillis(m.lock.expiresAt))
    .filter((time): time is number => time !== null)

  // Create only the seats not already held
  const created: (number | string)[] = []
  try {
    for (const seat of seats.filter((s) => !held.has(s))) {
      const lock = await createLock(showId, owner, seat, 'LOCKED')
      created.push(lock.id)
      const time = toMillis(lock.expiresAt)
      if (time !== null) expiries.push(time)
    }
  } catch (err) {
    await Promise.allSettled(created.map((id) => deleteLock(id, owner)))
    throw err
  }

  return expiries.length > 0 ? Math.min(...expiries) : null
}

// Step 2: after createBooking succeeds. Turns the temporary holds into permanent BOOKED locks.
export async function confirmSeats(
  showId: number,
  owner: SeatOwner,
  seats: string[],
): Promise<void> {
  const mine = await getMyLocks(showId, owner)

  // Remove the temporary holds for these seats
  await Promise.all(
    mine
      .filter((m) => m.status === 'LOCKED' && m.label && seats.includes(m.label))
      .map((m) => deleteLock(m.lock.id, owner)),
  )

  // Create the permanent locks
  const alreadyBooked = new Set(mine.filter((m) => m.status === 'BOOKED').map((m) => m.label))
  for (const seat of seats.filter((s) => !alreadyBooked.has(s))) {
    await createLock(showId, owner, seat, 'BOOKED')
  }
}