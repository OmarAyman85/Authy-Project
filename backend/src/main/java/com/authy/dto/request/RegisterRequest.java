package com.authy.dto.request;

import jakarta.validation.constraints.*;
import lombok.Data;

@Data
public class RegisterRequest {
    @NotBlank @Size(min = 2, max = 100)
    private String fullName;
    @NotBlank @Email
    private String email;
    @NotBlank @Size(min = 8, max = 128)
    private String password;
    @NotBlank
    private String confirmPassword;
    @AssertTrue(message = "You must accept the terms.")
    private boolean acceptTerms;
}
