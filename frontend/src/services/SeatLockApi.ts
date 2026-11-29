import { backendFacade } from './BackendFacade'
import { seatLabel } from './BookingApi'
import { isOwnLock, type SeatOwner } from './SeatOwner'
import type { SeatMap } from '@/types/show'

const LOCK_MINUTES = 5

interface SeatLockRecord {
  id: number | string
  showId: number
  seatId: number | string
  customerId?: number | null
  guestId?: string | null
  status: string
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

function createLock(showId: number, owner: SeatOwner, seat: string, status: string) {
  const now = new Date()
  const expires = new Date(now.getTime() + LOCK_MINUTES * 60 * 1000)
  return backendFacade.createSeatLock(showId, {
    showId,
    seatId: seat,
    customerId: owner.customerId ?? null,
    guestId: owner.guestId,
    status,
    lockedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  }) as Promise<{ id: number | string }>
}

function deleteLock(id: number | string, owner: SeatOwner) {
  return backendFacade.deleteSeatLock(id, {
    customerId: owner.customerId ?? null,
    guestId: owner.guestId,
  })
}

// Step 1: when the visitor continues (guest or logged in). Holds exactly the selected seats.
export async function holdSeats(
  showId: number,
  owner: SeatOwner,
  seats: string[],
  seatMap: SeatMap,
): Promise<void> {
  const mine = (await getMyLocks(showId, owner, seatMap)).filter((m) => m.status === 'LOCKED')

  // Release holds the visitor no longer wants
  await Promise.all(
    mine.filter((m) => !m.label || !seats.includes(m.label)).map((m) => deleteLock(m.lock.id, owner)),
  )

  // Create only the seats not already held
  const held = new Set(mine.map((m) => m.label))
  const created: (number | string)[] = []
  try {
    for (const seat of seats.filter((s) => !held.has(s))) {
      const lock = await createLock(showId, owner, seat, 'LOCKED')
      created.push(lock.id)
    }
  } catch (err) {
    await Promise.allSettled(created.map((id) => deleteLock(id, owner)))
    throw err
  }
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