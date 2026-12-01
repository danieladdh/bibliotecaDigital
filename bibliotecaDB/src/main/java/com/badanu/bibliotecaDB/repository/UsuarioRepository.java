package com.badanu.bibliotecaDB.repository;

import com.badanu.bibliotecaDB.model.Enums;
import com.badanu.bibliotecaDB.model.Usuario;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface UsuarioRepository extends MongoRepository<Usuario, String> {
    Optional<Usuario> findByMatricula(String matricula);
    Optional<Usuario> findByMatriculaAndActivoTrue(String matricula);
    boolean existsByMatricula(String matricula);
    List<Usuario> findByActivoTrue();
    List<Usuario> findByRolAndActivoTrue(Enums.Rol rol);
}
