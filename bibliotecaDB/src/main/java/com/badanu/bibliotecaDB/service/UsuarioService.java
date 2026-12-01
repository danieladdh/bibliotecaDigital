package com.badanu.bibliotecaDB.service;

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

import java.util.List;

@Service
@RequiredArgsConstructor
public class UsuarioService {

    public record PrestadorRequest(
            @NotBlank String nombre,
            @NotBlank String matricula,
            @NotBlank @Size(min = 6) String password
    ) {}

    public record ActualizarPrestadorRequest(
            @NotBlank String nombre,
            @NotBlank String matricula,
            @Size(min = 6) String password
    ) {}

    private final UsuarioRepository repo;
    private final PasswordEncoder enc;

    public Usuario crearPrestador(PrestadorRequest r) {
        String matriculaLimpia = r.matricula().trim();
        if (repo.existsByMatricula(matriculaLimpia)) {
            throw new ApiException(HttpStatus.CONFLICT, "El código ya está registrado");
        }

        Usuario u = new Usuario();
        u.setMatricula(matriculaLimpia);
        u.setNombre(r.nombre().trim());
        u.setPassword(enc.encode(r.password()));
        u.setRol(Rol.PRESTADOR);
        return repo.save(u);
    }

    public Usuario actualizarPrestador(String id, ActualizarPrestadorRequest r) {
        Usuario u = repo.findById(id)
                .filter(Usuario::isActivo)
                .filter(usuario -> usuario.getRol() == Rol.PRESTADOR)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Prestador no encontrado"));

        String matriculaLimpia = r.matricula().trim();
        repo.findByMatricula(matriculaLimpia).ifPresent(existente -> {
            if (!existente.getId().equals(id)) {
                throw new ApiException(HttpStatus.CONFLICT, "El código ya está registrado");
            }
        });

        u.setNombre(r.nombre().trim());
        u.setMatricula(matriculaLimpia);
        if (r.password() != null && !r.password().isBlank()) {
            u.setPassword(enc.encode(r.password()));
        }
        return repo.save(u);
    }

    public List<Usuario> listar(Rol rol) {
        return rol == null ? repo.findByActivoTrue() : repo.findByRolAndActivoTrue(rol);
    }

    public void baja(String id) {
        Usuario u = repo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Usuario no encontrado"));
        if (u.getRol() == Rol.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "No se puede dar de baja a un administrador");
        }
        u.setActivo(false);
        repo.save(u);
    }
}
