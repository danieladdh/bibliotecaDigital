package com.badanu.bibliotecaDB.controller;

import com.badanu.bibliotecaDB.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {
    private final AuthService service;

    @PostMapping("/login")
    public Map<String, Object> login(@Valid @RequestBody AuthService.LoginRequest r) {
        return service.login(r);
    }

    @PostMapping("/registro")
    @ResponseStatus(HttpStatus.CREATED)
    public void registro(@Valid @RequestBody AuthService.RegistroRequest r) {
        service.registrar(r);
    }
}