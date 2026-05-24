package com.authy.dto.response;

import lombok.Builder;
import lombok.Data;

@Data @Builder
public class MfaRequiredResponse {
    private final boolean requiresMfa = true;
    private String mfaToken;
}
