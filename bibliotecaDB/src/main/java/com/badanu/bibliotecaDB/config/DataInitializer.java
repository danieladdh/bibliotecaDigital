package com.badanu.bibliotecaDB.config;

import com.badanu.bibliotecaDB.model.Enums;
import com.badanu.bibliotecaDB.model.Usuario;
import com.badanu.bibliotecaDB.repository.UsuarioRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class DataInitializer {

    @Bean
    CommandLineRunner seedAdmin(UsuarioRepository repo, PasswordEncoder enc) {
        return args -> {
            if (!repo.existsByMatricula("ADMIN001")) {
                Usuario u = new Usuario();
                u.setMatricula("ADMIN001");
                u.setNombre("Administrador");
                u.setPassword(enc.encode("CambiaEsto123"));
                u.setRol(Enums.Rol.ADMIN);
                repo.save(u);
            }
        };
    }
}