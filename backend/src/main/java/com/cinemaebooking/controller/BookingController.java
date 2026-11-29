
package com.cinemaebooking.controller;

import com.cinemaebooking.model.booking.Booking;
import com.cinemaebooking.model.movie.Movie;
import com.cinemaebooking.model.user.User;
import com.cinemaebooking.repository.MovieRepository;
import com.cinemaebooking.repository.UserRepository;
import com.cinemaebooking.service.BookingService;
import com.cinemaebooking.service.EmailService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mail.MailException;
import org.springframework.security.core.Authentication;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/bookings")
@CrossOrigin(origins = "*")
public class BookingController {

    private static final Logger logger = LoggerFactory.getLogger(BookingController.class);

    private final BookingService bookingService;
    private final UserRepository userRepository;
    private final MovieRepository movieRepository;
    private final EmailService emailService;

    public BookingController(
            BookingService bookingService,
            UserRepository userRepository,
            MovieRepository movieRepository,
            EmailService emailService) {
        this.bookingService = bookingService;
        this.userRepository = userRepository;
        this.movieRepository = movieRepository;
        this.emailService = emailService;
    }

    // POST /bookings
    @PostMapping
    public ResponseEntity<?> addBooking(
            @RequestBody Booking booking,
            Authentication authentication) {

        if (authentication == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Login required."));
        }

        User user = userRepository
                .findByEmailIgnoreCase(authentication.getName())
                .orElse(null);

        if (user == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "User not found."));
        }

        // Associate the booking with the logged-in user
        booking.setCustomerId(user.getId());

        Booking savedBooking = bookingService.addBooking(booking);
        String recipient = StringUtils.hasText(savedBooking.getConfirmationEmail())
                ? savedBooking.getConfirmationEmail()
                : user.getEmail();
        String movieTitle = savedBooking.getMovieId() == null
                ? "Unknown movie"
                : movieRepository.findById(savedBooking.getMovieId())
                        .map(Movie::getTitle)
                        .orElse("Movie #" + savedBooking.getMovieId());

        try {
            emailService.sendBookingConfirmationEmail(recipient, savedBooking, movieTitle);
        } catch (MailException e) {
            logger.error("Booking {} was saved, but its confirmation email could not be sent",
                    savedBooking.getId(), e);
        }

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(savedBooking);
    }

    // GET /bookings/user/{userId}
    @GetMapping("/user/{userId}")
    public ResponseEntity<?> getBookingsByUserID(
            @PathVariable Integer userId,
            Authentication authentication) {

        if (authentication == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Login required."));
        }

        User user = userRepository
                .findByEmailIgnoreCase(authentication.getName())
                .orElse(null);

        if (user == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "User not found."));
        }

        if (!user.getId().equals(userId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Access denied."));
        }

        List<Booking> bookings =
                bookingService.getBookingsByUserID(userId);

        return ResponseEntity.ok(bookings);
    }
}
