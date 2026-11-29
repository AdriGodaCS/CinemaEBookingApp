package com.cinemaebooking.service;

import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.mail.MailSendException;
import org.springframework.stereotype.Service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;

import com.cinemaebooking.model.booking.Booking;

import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class EmailService {

    private final JavaMailSender mailSender;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    public void sendBookingConfirmationEmail(
            String toEmail,
            Booking booking,
            String movieTitle) {
        String bookingReference = booking.getBookingNumber() == null
                ? String.valueOf(booking.getId())
                : booking.getBookingNumber();
        StringBuilder text = new StringBuilder()
                .append("Your booking is confirmed.\n\n")
                .append("Booking reference: ").append(bookingReference).append('\n')
                .append("Movie: ").append(movieTitle).append('\n')
                .append("Show date: ").append(booking.getShowDate()).append('\n')
                .append("Show time: ").append(booking.getShowTime()).append('\n')
                .append("Showroom: ").append(booking.getShowroomId()).append('\n')
                .append("\nTickets:\n");

        List<Map<String, Object>> tickets = booking.getTickets();
        if (tickets != null) {
            for (Map<String, Object> ticket : tickets) {
                text.append("- ")
                        .append(ticket.getOrDefault("ticket_type", "Ticket"))
                        .append(" | Seat: ")
                        .append(ticket.getOrDefault("seat_id", "N/A"))
                        .append(" | Price: ")
                        .append(formatAmount(ticket.get("price")))
                        .append('\n');
            }
        }

        text.append("\nSubtotal: ").append(formatAmount(booking.getSubtotal())).append('\n')                
                .append("Total: ").append(formatAmount(booking.getTotal())).append('\n');                

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true);
            helper.setTo(toEmail);
            helper.setSubject("Booking Confirmation - " + bookingReference);
            helper.setText(text.toString());
            mailSender.send(message);
        } catch (MessagingException e) {
            throw new MailSendException("Failed to send booking confirmation email", e);
        }
    }

    private String formatAmount(Object amount) {
        if (!(amount instanceof Number number)) {
            return "N/A";
        }

        return String.format(Locale.US, "$%.2f", number.doubleValue());
    }

    public void sendVerificationEmail(String toEmail, Integer userId, String token) {
        String verificationLink = "http://localhost:5173/verifyaccount?userId="
            + userId
            + "&token="
            + token;

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true);

            helper.setTo(toEmail);
            helper.setSubject("Verify Your Account");
            helper.setText("<p>Click the link below to verify your account:</p>"
                    + "<a href=\"" + verificationLink + "\">Verify Account</a>", true);

            mailSender.send(message);
        } catch (MessagingException e) {
            throw new RuntimeException("Failed to send email", e);
        }
    }

    public void sendEmailForUpdataProfile(String toEmail) {

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true);

            helper.setTo(toEmail);
            helper.setSubject("Profile Updated");
            helper.setText("<p>Your profile has just been updated.</p>", true);

            mailSender.send(message);
        } catch (MessagingException e) {
            throw new RuntimeException("Failed to send email", e);
        }
    }

    public void sendEmailToChangePassword(
            String toEmail,
            Integer userId,
            String token) {

        String resetPasswordLink = "http://localhost:5173/reset-password"
                + "?userId="
                + userId
                + "&token="
                + token;

        try {

            MimeMessage message = mailSender.createMimeMessage();

            MimeMessageHelper helper = new MimeMessageHelper(
                    message,
                    true);

            helper.setTo(toEmail);

            helper.setSubject(
                    "Password Change Request");

            helper.setText(
                    "<p>Follow the link below to reset your password.</p>"
                            + "<p>"
                            + "<a href=\""
                            + resetPasswordLink
                            + "\">Reset Password</a>"
                            + "</p>",
                    true);

            mailSender.send(message);

        } catch (MessagingException e) {

            throw new RuntimeException(
                    "Failed to send password reset email",
                    e);
        }
    }
    public void sendEmailPromotion(String toEmail, String promoCode) {

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true);

            helper.setTo(toEmail);
            helper.setSubject("Cinema E-Booking Promo Code");
            helper.setText("<p>Your promo code is: " + promoCode + ".</p>", true);

            mailSender.send(message);
        } catch (MessagingException e) {
            throw new RuntimeException("Failed to send email", e);
        }
    }
}