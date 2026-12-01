package com.badanu.bibliotecaDB.controller;

import com.badanu.bibliotecaDB.model.Enums.Rol;
import com.badanu.bibliotecaDB.model.Usuario;
import com.badanu.bibliotecaDB.service.UsuarioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/usuarios")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class UsuarioController {
    private final UsuarioService service;

    @PostMapping("/prestadores")
    @ResponseStatus(HttpStatus.CREATED)
    public Usuario crearPrestador(@Valid @RequestBody UsuarioService.PrestadorRequest r) {
        return service.crearPrestador(r);
    }

    @PutMapping("/{id}")
    public Usuario actualizarPrestador(@PathVariable String id,
                                       @Valid @RequestBody UsuarioService.ActualizarPrestadorRequest r) {
        return service.actualizarPrestador(id, r);
    }

    @GetMapping
    public List<Usuario> listar(@RequestParam(required = false) Rol rol) {
        return service.listar(rol);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void baja(@PathVariable String id) { service.baja(id); }
}
