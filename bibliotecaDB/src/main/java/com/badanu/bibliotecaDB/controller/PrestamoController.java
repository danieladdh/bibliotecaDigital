package com.badanu.bibliotecaDB.controller;

import com.badanu.bibliotecaDB.model.Prestamo;
import com.badanu.bibliotecaDB.service.PrestamoService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/prestamos")
@RequiredArgsConstructor
public class PrestamoController {

    public record SolicitudRequest(@NotNull Integer libroId) {}

    private final PrestamoService service;

    // ---------- ESTUDIANTE ----------
    @PostMapping
    @PreAuthorize("hasRole('ESTUDIANTE')")
    @ResponseStatus(HttpStatus.CREATED)
    public Prestamo solicitar(@Valid @RequestBody SolicitudRequest body, Authentication auth) {
        return service.solicitar(auth.getName(), body.libroId());
    }

    @GetMapping("/mis-solicitudes")
    @PreAuthorize("hasRole('ESTUDIANTE')")
    public List<Prestamo> misSolicitudes(Authentication auth) {
        return service.misSolicitudes(auth.getName());
    }

    @GetMapping("/mis-prestamos")
    @PreAuthorize("hasRole('ESTUDIANTE')")
    public List<Prestamo> historial(Authentication auth,
                                    @RequestParam(required = false) String categoria,
                                    @RequestParam(required = false) String estado,
                                    @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
                                    @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta) {
        return service.buscar(auth.getName(), null, categoria, null,
                estado, desde, hasta, null, null);
    }

    // ---------- PRESTADOR ----------
    @GetMapping("/pendientes")
    @PreAuthorize("hasRole('PRESTADOR')")
    public List<Prestamo> pendientes() {
        return service.pendientes();
    }

    @PatchMapping("/{id}/aprobar")
    @PreAuthorize("hasRole('PRESTADOR')")
    public Prestamo aprobar(@PathVariable String id, Authentication auth) {
        return service.aprobar(id, auth.getName());
    }

    @PatchMapping("/{id}/rechazar")
    @PreAuthorize("hasRole('PRESTADOR')")
    public Prestamo rechazar(@PathVariable String id) {
        return service.rechazar(id);
    }

    @PatchMapping("/{id}/devolver")
    @PreAuthorize("hasRole('PRESTADOR')")
    public Prestamo devolver(@PathVariable String id,
                             @RequestParam(defaultValue = "false") boolean danio) {
        return service.devolver(id, danio);
    }

    // ---------- PRESTADOR y ADMIN --------
    @GetMapping
    @PreAuthorize("hasAnyRole('PRESTADOR','ADMIN')")
    public List<Prestamo> historialGlobal(
            @RequestParam(required = false) String estudianteId,
            @RequestParam(required = false) String estudiante,
            @RequestParam(required = false) String categoria,
            @RequestParam(required = false) String titulo,
            @RequestParam(required = false) String estado,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate vencDesde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate vencHasta) {
        return service.buscar(estudianteId, estudiante, categoria, titulo, estado,
                desde, hasta, vencDesde, vencHasta);
    }
}
