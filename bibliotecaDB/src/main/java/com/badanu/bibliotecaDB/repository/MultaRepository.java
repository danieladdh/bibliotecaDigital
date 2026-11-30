package com.badanu.bibliotecaDB.repository;

import com.badanu.bibliotecaDB.model.Enums;
import com.badanu.bibliotecaDB.model.Multa;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface MultaRepository extends MongoRepository<Multa, String> {
    List<Multa> findByEstudianteId(String estudianteId);
    List<Multa> findByMatricula(String matricula);
    boolean existsByEstudianteIdAndEstado(String estudianteId, Enums.EstadoMulta estado);
}