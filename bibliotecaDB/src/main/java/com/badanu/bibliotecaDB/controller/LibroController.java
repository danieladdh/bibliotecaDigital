package com.badanu.bibliotecaDB.controller;

import com.badanu.bibliotecaDB.model.Libro;
import com.badanu.bibliotecaDB.service.LibroService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/libros")
@RequiredArgsConstructor
public class LibroController {
    private final LibroService service;

    @GetMapping
    public List<Libro> buscar(@RequestParam(required = false) String q,
                              @RequestParam(required = false) String genero,
                              @RequestParam(required = false) Boolean disponible) {
        return service.buscar(q, genero, disponible);
    }

    @GetMapping("/populares")
    public List<Libro> populares() {
        return service.populares();
    }

    @GetMapping("/{id}")
    public Libro detalle(@PathVariable Integer id) {
        return service.obtener(id);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public Libro crear(@Valid @RequestBody Libro libro) {
        return service.crear(libro);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public Libro actualizar(@PathVariable Integer id, @Valid @RequestBody Libro libro) {
        return service.actualizar(id, libro);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void baja(@PathVariable Integer id) {
        service.baja(id);
    }
}