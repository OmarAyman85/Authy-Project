package com.authy;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableAsync
public class AuthyApplication {
    public static void main(String[] args) {
        SpringApplication.run(AuthyApplication.class, args);
    }
}
