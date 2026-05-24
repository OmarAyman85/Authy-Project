package com.authy.dto.response;

import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data @Builder
public class MfaSetupResponse {
    private String secret;
    private String qrCodeUri;
    private List<String> recoveryCodes;
}
