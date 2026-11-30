package com.badanu.bibliotecaDB.controller;

import com.badanu.bibliotecaDB.model.Multa;
import com.badanu.bibliotecaDB.service.MultaService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/multas")
@RequiredArgsConstructor
public class MultaController {
    private final MultaService service;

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