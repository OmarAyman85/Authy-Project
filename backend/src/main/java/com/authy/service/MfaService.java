package com.authy.service;

import com.authy.entity.MfaRecoveryCode;
import com.authy.entity.User;
import com.authy.repository.MfaRecoveryCodeRepository;
import dev.samstevens.totp.code.*;
import dev.samstevens.totp.qr.QrData;
import dev.samstevens.totp.qr.ZxingPngQrGenerator;
import dev.samstevens.totp.secret.DefaultSecretGenerator;
import dev.samstevens.totp.time.SystemTimeProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

@Service
@RequiredArgsConstructor
public class MfaService {

    private final EncryptionService encryptionService;
    private final MfaRecoveryCodeRepository recoveryCodeRepo;
    private final BCryptPasswordEncoder bCryptPasswordEncoder;

    public String generateSecret() {
        return new DefaultSecretGenerator(32).generate();
    }

    public String buildQrCodeUri(String secret, String email) {
        QrData data = new QrData.Builder()
                .label(email)
                .secret(secret)
                .issuer("Authy")
                .algorithm(HashingAlgorithm.SHA1)
                .digits(6)
                .period(30)
                .build();
        return data.getUri();
    }

    public String generateQrCodeDataUrl(String secret, String email) {
        try {
            QrData data = new QrData.Builder()
                    .label(email)
                    .secret(secret)
                    .issuer("Authy")
                    .algorithm(HashingAlgorithm.SHA1)
                    .digits(6)
                    .period(30)
                    .build();
            ZxingPngQrGenerator generator = new ZxingPngQrGenerator();
            byte[] qrBytes = generator.generate(data);
            return "data:image/png;base64," + Base64.getEncoder().encodeToString(qrBytes);
        } catch (Exception e) {
            throw new RuntimeException("QR code generation failed", e);
        }
    }

    public boolean verifyCode(String secret, String code) {
        try {
            CodeGenerator generator = new DefaultCodeGenerator(HashingAlgorithm.SHA1);
            CodeVerifier verifier = new DefaultCodeVerifier(generator, new SystemTimeProvider());
            return verifier.isValidCode(secret, code);
        } catch (Exception e) {
            return false;
        }
    }

    public String encryptSecret(String secret) {
        return encryptionService.encrypt(secret);
    }

    public String decryptSecret(String encryptedSecret) {
        return encryptionService.decrypt(encryptedSecret);
    }

    @Transactional
    public List<String> generateAndSaveRecoveryCodes(User user) {
        recoveryCodeRepo.deleteAllByUser(user);

        List<String> codes = new ArrayList<>();
        List<MfaRecoveryCode> entities = new ArrayList<>();
        SecureRandom rng = new SecureRandom();

        for (int i = 0; i < 8; i++) {
            String raw = generateRecoveryCode(rng);
            codes.add(raw);
            entities.add(MfaRecoveryCode.builder()
                    .user(user)
                    .codeHash(bCryptPasswordEncoder.encode(raw))
                    .build());
        }
        recoveryCodeRepo.saveAll(entities);
        return codes;
    }

    @Transactional
    public boolean useRecoveryCode(User user, String rawCode) {
        List<MfaRecoveryCode> unused = recoveryCodeRepo.findAllByUserAndUsedFalse(user);
        for (MfaRecoveryCode rc : unused) {
            if (bCryptPasswordEncoder.matches(rawCode, rc.getCodeHash())) {
                rc.setUsed(true);
                recoveryCodeRepo.save(rc);
                return true;
            }
        }
        return false;
    }

    private String generateRecoveryCode(SecureRandom rng) {
        String chars = "abcdefghjkmnpqrstuvwxyz23456789";
        StringBuilder sb = new StringBuilder();
        for (int g = 0; g < 3; g++) {
            if (g > 0) sb.append('-');
            for (int c = 0; c < 4; c++) sb.append(chars.charAt(rng.nextInt(chars.length())));
        }
        return sb.toString();
    }
}
