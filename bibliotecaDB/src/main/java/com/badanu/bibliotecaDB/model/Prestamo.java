package com.badanu.bibliotecaDB.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.LocalDate;

@Data
@Document("prestamos")
public class Prestamo {
    @Id
    private String id;
    private Integer libroId;
    private String tituloLibro;        // snapshot para el historial
    private String categoriaLibro;
    private String estudianteId, matricula, nombreEstudiante;
    private Enums.EstadoPrestamo estado;
    private Instant fechaSolicitud;
    private LocalDate recoleccionDesde, recoleccionHasta;
    private Instant fechaAprobacion, fechaVencimiento, fechaDevolucionReal;
    private String aprobadoPor;
}
