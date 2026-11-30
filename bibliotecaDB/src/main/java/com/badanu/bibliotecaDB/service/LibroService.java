package com.badanu.bibliotecaDB.service;

import com.badanu.bibliotecaDB.exception.ApiException;
import com.badanu.bibliotecaDB.model.Libro;
import com.badanu.bibliotecaDB.repository.LibroRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class LibroService {

    private final LibroRepository repo;
    private final MongoTemplate mongo;

    public List<Libro> buscar(String q, String genero, Boolean disponible) {
        Criteria c = Criteria.where("activo").is(true);
        if (q != null && !q.isBlank()) {
            String rx = Pattern.quote(q.trim());
            c.orOperator(
                    Criteria.where("titulo").regex(rx, "i"),
                    Criteria.where("autor").regex(rx, "i")
            );
        }
        if (genero != null && !genero.isBlank()) {
            c.and("genero").is(genero.trim());
        }
        if (Boolean.TRUE.equals(disponible)) {
            c.and("stockDisponible").gt(0);
        }
        return mongo.find(Query.query(c), Libro.class);
    }

    public List<Libro> populares() {
        return repo.findTop10ByActivoTrueOrderByCalificacionDesc();
    }

    public Libro obtener(Integer id) {
        return repo.findByIdAndActivoTrue(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Libro no encontrado"));
    }

    public Libro crear(Libro l) {
        if (l.getStockTotal() == null || l.getStockTotal() < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El stock total debe ser mayor o igual a 0");
        }
        l.setId(repo.findTopByOrderByIdDesc().map(x -> x.getId() + 1).orElse(1));
        l.setStockDisponible(l.getStockTotal());
        l.setActivo(true);
        return repo.save(l);
    }

    public Libro actualizar(Integer id, Libro datos) {
        Libro existente = obtener(id);

        if (datos.getStockTotal() != null) {
            if (datos.getStockTotal() < 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "El stock total no puede ser negativo");
            }
            int prestadosActuales = existente.getStockTotal() - existente.getStockDisponible();
            if (datos.getStockTotal() < prestadosActuales) {
                throw new ApiException(HttpStatus.CONFLICT,
                        "No se puede reducir el stock total a " + datos.getStockTotal() +
                                " porque hay " + prestadosActuales + " ejemplar(es) actualmente prestado(s)");
            }
            existente.setStockTotal(datos.getStockTotal());
            existente.setStockDisponible(datos.getStockTotal() - prestadosActuales);
        }

        existente.setTitulo(datos.getTitulo());
        existente.setAutor(datos.getAutor());
        existente.setGenero(datos.getGenero());
        existente.setCategoria(datos.getCategoria());
        existente.setDescripcion(datos.getDescripcion());
        existente.setPortadaUrl(datos.getPortadaUrl());
        existente.setAnio(datos.getAnio());
        existente.setCalificacion(datos.getCalificacion());

        return repo.save(existente);
    }

    public void baja(Integer id) {
        Libro l = obtener(id);
        l.setActivo(false);
        repo.save(l);
    }
}