package com.badanu.bibliotecaDB.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Data
@Document("multas")
public class Multa {
    @Id
    private String id;
    private String prestamoId, estudianteId, matricula;
    private Enums.TipoMulta tipo;
    private int diasRetraso;
    private int monto;
    private Enums.EstadoMulta estado = Enums.EstadoMulta.PENDIENTE;
    private Instant fechaCreacion, fechaPago;
    private String motivo;
}
