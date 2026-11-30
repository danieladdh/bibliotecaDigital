package com.badanu.bibliotecaDB.service;

import com.badanu.bibliotecaDB.config.JwtService;
import com.badanu.bibliotecaDB.exception.ApiException;
import com.badanu.bibliotecaDB.model.Enums.Rol;
import com.badanu.bibliotecaDB.model.Usuario;
import com.badanu.bibliotecaDB.repository.UsuarioRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
@RequiredArgsConstructor
public class AuthService {

    public record LoginRequest(@NotBlank String matricula, @NotBlank String password) {}

    public record RegistroRequest(@NotBlank String nombre,
                                  @NotBlank String matricula,
                                  @Size(min = 6) String password) {}

    private final UsuarioRepository repo;
    private final PasswordEncoder enc;
    private final JwtService jwt;

    public Map<String, Object> login(LoginRequest r) {
        Usuario u = repo.findByMatriculaAndActivoTrue(r.matricula())
                .filter(x -> enc.matches(r.password(), x.getPassword()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Credenciales inválidas"));
        return Map.of("token", jwt.generar(u), "rol", u.getRol(), "nombre", u.getNombre());
    }

    public void registrar(RegistroRequest r) {
        if (repo.existsByMatricula(r.matricula()))
            throw new ApiException(HttpStatus.CONFLICT, "La matrícula ya está registrada");
        Usuario u = new Usuario();
        u.setMatricula(r.matricula());
        u.setNombre(r.nombre());
        u.setPassword(enc.encode(r.password()));
        u.setRol(Rol.ESTUDIANTE);
        repo.save(u);
    }
}