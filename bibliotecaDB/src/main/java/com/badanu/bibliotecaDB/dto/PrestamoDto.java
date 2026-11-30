package com.badanu.bibliotecaDB.dto;

import com.badanu.bibliotecaDB.model.Enums;
import com.badanu.bibliotecaDB.model.Prestamo;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonUnwrapped;

import java.time.Instant;

public record PrestamoDto(@JsonUnwrapped Prestamo p) {

    @JsonProperty("estadoVisible")
    public String estadoVisible() {
        if (p == null || p.getEstado() == null) {
            return null;
        }
        if (p.getEstado() == Enums.EstadoPrestamo.ACTIVO
                && p.getFechaVencimiento() != null
                && Instant.now().isAfter(p.getFechaVencimiento())) {
            return "VENCIDO_PENDIENTE";
        }
        return p.getEstado().name();
    }
}