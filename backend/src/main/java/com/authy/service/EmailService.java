package com.authy.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);
    private final JavaMailSender mailSender;

    @Value("${spring.mail.username}")
    private String fromAddress;

    @Async
    public void sendVerificationOtp(String to, String otp) {
        send(to, "Verify your Authy account",
                "Your email verification code is: " + otp + "\n\nThis code expires in 10 minutes.");
    }

    @Async
    public void sendPasswordReset(String to, String resetLink) {
        send(to, "Reset your Authy password",
                "Click the link below to reset your password:\n\n" + resetLink + "\n\nThis link expires in 15 minutes and can only be used once.");
    }

    @Async
    public void sendNewLoginAlert(String to, String ip, String device) {
        send(to, "New sign-in to your Authy account",
                "A new sign-in was detected from " + device + " (" + ip + ").\n\nIf this was you, no action needed. If not, secure your account immediately.");
    }

    private void send(String to, String subject, String body) {
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(fromAddress);
            msg.setTo(to);
            msg.setSubject(subject);
            msg.setText(body);
            mailSender.send(msg);
        } catch (Exception e) {
            log.error("Failed to send email to {}: {}", to, e.getMessage());
        }
    }
}
