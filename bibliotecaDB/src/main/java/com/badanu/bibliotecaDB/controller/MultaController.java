package com.badanu.bibliotecaDB.controller;

import com.badanu.bibliotecaDB.model.Multa;
import com.badanu.bibliotecaDB.model.Enums.TipoMulta;
import com.badanu.bibliotecaDB.service.MultaService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/multas")
@RequiredArgsConstructor
public class MultaController {
    public record CrearMultaRequest(
            @NotBlank String prestamoId,
            @NotNull TipoMulta tipo,
            @Positive int monto,
            @NotBlank String motivo
    ) {}

    private final MultaService service;

    @PostMapping
    @PreAuthorize("hasAnyRole('PRESTADOR','ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public Multa crear(@Valid @RequestBody CrearMultaRequest request) {
        return service.crearManual(request.prestamoId(), request.tipo(), request.monto(), request.motivo());
    }

    @GetMapping("/mias")
    @PreAuthorize("hasRole('ESTUDIANTE')")
    public List<Multa> mias(Authentication auth) {
        return service.porEstudiante(auth.getName());
    }

    @PatchMapping("/{id}/pagar")
    @PreAuthorize("hasRole('ESTUDIANTE')")
    public Multa pagar(@PathVariable String id, Authentication auth) {
        return service.pagar(id, auth.getName());
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('PRESTADOR','ADMIN')")
    public List<Multa> listar(@RequestParam(required = false) String matricula) {
        return service.listar(matricula);
    }
}