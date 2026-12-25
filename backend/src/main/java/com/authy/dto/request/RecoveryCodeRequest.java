package com.authy.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class RecoveryCodeRequest {
    @NotBlank
    private String mfaToken;
    @NotBlank
    private String code;
}
