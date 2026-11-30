package com.badanu.bibliotecaDB.repository;

import com.badanu.bibliotecaDB.model.Enums;
import com.badanu.bibliotecaDB.model.Prestamo;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface PrestamoRepository extends MongoRepository<Prestamo, String> {
    List<Prestamo> findByEstudianteIdOrderByFechaSolicitudDesc(String estudianteId);
    List<Prestamo> findByEstadoOrderByFechaSolicitudAsc(Enums.EstadoPrestamo estado);
    boolean existsByEstudianteIdAndLibroIdAndEstadoIn(String e, Integer l, Collection<Enums.EstadoPrestamo> estados);
    boolean existsByEstudianteIdAndEstadoAndFechaVencimientoBefore(String e, Enums.EstadoPrestamo s, Instant ahora);
}