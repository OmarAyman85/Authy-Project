package com.authy.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class MfaChallengeRequest {
    @NotBlank
    private String mfaToken;
    @NotBlank @Size(min = 6, max = 6)
    private String code;
}
