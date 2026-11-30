package com.badanu.bibliotecaDB.repository;

import com.badanu.bibliotecaDB.model.Libro;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface LibroRepository extends MongoRepository<Libro, Integer> {
    Optional<Libro> findByIdAndActivoTrue(Integer id);
    List<Libro> findTop10ByActivoTrueOrderByCalificacionDesc();
    Optional<Libro> findTopByOrderByIdDesc();
}