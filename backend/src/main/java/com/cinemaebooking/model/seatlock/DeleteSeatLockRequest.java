package com.cinemaebooking.model.seatlock;

public record DeleteSeatLockRequest(
    Integer customerId,
    String guestId
) {
}