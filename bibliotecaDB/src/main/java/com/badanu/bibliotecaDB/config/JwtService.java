package com.badanu.bibliotecaDB.config;

import com.badanu.bibliotecaDB.model.Usuario;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Objects;

@Service
public class JwtService {

    private final SecretKey key;
    private final long exp;

    public JwtService(@Value("${jwt.secret}") String secret,
                      @Value("${jwt.expiration}") long exp) {
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            throw new IllegalArgumentException(
                    "app.jwt.secret debe tener al menos 32 caracteres (256 bits) para HMAC-SHA256"
            );
        }
        this.key = Keys.hmacShaKeyFor(keyBytes);
        this.exp = exp;
    }

    public String generar(Usuario u) {
        Objects.requireNonNull(u.getId(), "El ID del usuario no puede ser nulo al generar el JWT");
        Objects.requireNonNull(u.getRol(), "El rol del usuario no puede ser nulo al generar el JWT");

        Date ahora = new Date();
        return Jwts.builder()
                .subject(u.getId())
                .claim("rol", u.getRol().name())
                .claim("matricula", u.getMatricula())
                .issuedAt(ahora)
                .expiration(new Date(ahora.getTime() + exp))
                .signWith(key)
                .compact();
    }

    public Claims leer(String token) {
        return Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}