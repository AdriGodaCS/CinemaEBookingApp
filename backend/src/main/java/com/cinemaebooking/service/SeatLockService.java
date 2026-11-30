package com.cinemaebooking.service;

import com.cinemaebooking.model.seatlock.*;
import com.cinemaebooking.repository.SeatLockRepository;

import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
public class SeatLockService {

    private final SeatLockRepository seatLockRepository;
    private static final long HOLD_MINUTES = 1;

    public SeatLockService(SeatLockRepository seatLockRepository) {
        this.seatLockRepository = seatLockRepository;
    }

    public SeatLock getById(String id) {
        SeatLock seatLock = seatLockRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException(
                    "SeatLock not found with id" + id));
        return seatLock;
    }

    private boolean isExpiredHold(SeatLock lock) {
        if (!"LOCKED".equalsIgnoreCase(lock.getStatus())) return false;
        try {
            return Instant.parse(lock.getExpiresAt()).isBefore(Instant.now());
        } catch (DateTimeParseException | NullPointerException e) {
            return false;
        }
    }

    public List<SeatLock> getByShowId(Integer showId) {
        List<SeatLock> active = new ArrayList<>();
        for (SeatLock lock : seatLockRepository.findByShowId(showId)) {
            if (isExpiredHold(lock)) {
                seatLockRepository.delete(lock);
            } else {
                active.add(lock);
            }
        }
        return active;
    }

    public SeatLock createSeatLock(CreateSeatLockRequest request) {
        // expired holds free the seat; anything else blocks it
        for (SeatLock existing : seatLockRepository.findByShowIdAndSeatId(request.showId(), request.seatId())) {
            if (isExpiredHold(existing)) {
                seatLockRepository.delete(existing);
            } else {
                throw new IllegalArgumentException("Cannot select a seat that is already locked.");
            }
        }
        SeatLock seatLock = new SeatLock();
                    
        seatLock.setShowId(request.showId());
        seatLock.setSeatId(request.seatId());
        seatLock.setCustomerId(request.customerId());
        seatLock.setGuestId(request.guestId());
        seatLock.setStatus(request.status());

        Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        seatLock.setLockedAt(now.toString());
        if ("LOCKED".equalsIgnoreCase(request.status())) {
            seatLock.setExpiresAt(now.plus(HOLD_MINUTES, ChronoUnit.MINUTES).toString());
        } else {
            seatLock.setExpiresAt(request.expiresAt());
        }

        return seatLockRepository.save(seatLock);
    }

    public void deleteSeatLock(String id, DeleteSeatLockRequest request) {
    SeatLock lock = getById(id);

    boolean guestMatches = request.guestId() != null
        && request.guestId().equals(lock.getGuestId());
    boolean customerMatches = request.customerId() != null
        && request.customerId().equals(lock.getCustomerId());

    if (!guestMatches && !customerMatches) {
        throw new ResponseStatusException(
            HttpStatus.FORBIDDEN, "You do not own this seat lock.");
    }

    seatLockRepository.delete(lock);
}
}
