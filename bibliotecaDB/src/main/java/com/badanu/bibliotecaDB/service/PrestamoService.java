package com.badanu.bibliotecaDB.service;

import com.badanu.bibliotecaDB.exception.ApiException;
import com.badanu.bibliotecaDB.model.Enums;
import com.badanu.bibliotecaDB.model.Libro;
import com.badanu.bibliotecaDB.model.Prestamo;
import com.badanu.bibliotecaDB.model.Usuario;
import com.badanu.bibliotecaDB.repository.LibroRepository;
import com.badanu.bibliotecaDB.repository.MultaRepository;
import com.badanu.bibliotecaDB.repository.PrestamoRepository;
import com.badanu.bibliotecaDB.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class PrestamoService {
    private static final int DIAS_PRESTAMO = 14;

    private final PrestamoRepository prestamos;
    private final LibroRepository libros;
    private final UsuarioRepository usuarios;
    private final MultaRepository multas;
    private final MultaService multaService;
    private final MongoTemplate mongo;

    // ---- ESTUDIANTE ----
    public Prestamo solicitar(String estudianteId, Integer libroId) {
        if (libroId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El libroId es obligatorio");
        }
        Usuario est = usuarios.findById(estudianteId)
                .filter(Usuario::isActivo)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Estudiante no encontrado o inactivo"));

        Libro libro = libros.findByIdAndActivoTrue(libroId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Libro no encontrado"));

        if (libro.getStockDisponible() <= 0) {
            throw new ApiException(HttpStatus.CONFLICT, "Libro agotado");
        }
        if (multas.existsByEstudianteIdAndEstado(estudianteId, Enums.EstadoMulta.PENDIENTE)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Tienes multas pendientes");
        }
        if (prestamos.existsByEstudianteIdAndEstadoAndFechaVencimientoBefore(
                estudianteId, Enums.EstadoPrestamo.ACTIVO, Instant.now())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Tienes un préstamo vencido sin entregar");
        }
        if (prestamos.existsByEstudianteIdAndLibroIdAndEstadoIn(estudianteId, libroId,
                List.of(Enums.EstadoPrestamo.EN_ESPERA, Enums.EstadoPrestamo.ACTIVO))) {
            throw new ApiException(HttpStatus.CONFLICT, "Ya tienes una solicitud o préstamo de este libro");
        }

        LocalDate hoy = LocalDate.now();
        Prestamo p = new Prestamo();
        p.setLibroId(libroId);
        p.setTituloLibro(libro.getTitulo());
        p.setCategoriaLibro(libro.getCategoria());
        p.setEstudianteId(estudianteId);
        p.setMatricula(est.getMatricula());
        p.setNombreEstudiante(est.getNombre());
        p.setEstado(Enums.EstadoPrestamo.EN_ESPERA);
        p.setFechaSolicitud(Instant.now());
        p.setRecoleccionDesde(sumarDiasHabiles(hoy, 3));
        p.setRecoleccionHasta(sumarDiasHabiles(hoy, 4));
        return prestamos.save(p);
    }

    public List<Prestamo> misSolicitudes(String estudianteId) {
        return prestamos.findByEstudianteIdOrderByFechaSolicitudDesc(estudianteId);
    }

    // ---- PRESTADOR ----
    public List<Prestamo> pendientes() {
        return prestamos.findByEstadoOrderByFechaSolicitudAsc(Enums.EstadoPrestamo.EN_ESPERA);
    }

    public Prestamo aprobar(String prestamoId, String prestadorId) {
        Prestamo p = obtener(prestamoId, Enums.EstadoPrestamo.EN_ESPERA);

        // Descuento atómico: solo si hay stock
        Libro actualizado = mongo.findAndModify(
                Query.query(Criteria.where("_id").is(p.getLibroId()).and("stockDisponible").gt(0)),
                new Update().inc("stockDisponible", -1),
                FindAndModifyOptions.options().returnNew(true),
                Libro.class
        );
        if (actualizado == null) {
            throw new ApiException(HttpStatus.CONFLICT, "Sin stock disponible");
        }

        try {
            Instant ahora = Instant.now();
            p.setEstado(Enums.EstadoPrestamo.ACTIVO);
            p.setFechaAprobacion(ahora);
            p.setFechaVencimiento(ahora.plus(DIAS_PRESTAMO, ChronoUnit.DAYS));
            p.setAprobadoPor(prestadorId);
            return prestamos.save(p);
        } catch (Exception ex) {
            // Compensación en caso de fallo al guardar el préstamo
            mongo.updateFirst(Query.query(Criteria.where("_id").is(p.getLibroId())),
                    new Update().inc("stockDisponible", 1), Libro.class);
            throw ex;
        }
    }

    public Prestamo rechazar(String prestamoId) {
        Prestamo p = obtener(prestamoId, Enums.EstadoPrestamo.EN_ESPERA);
        p.setEstado(Enums.EstadoPrestamo.RECHAZADA);
        return prestamos.save(p);
    }

    public Prestamo devolver(String prestamoId, boolean hayDanio) {
        Prestamo p = obtener(prestamoId, Enums.EstadoPrestamo.ACTIVO);
        Instant ahora = Instant.now();
        p.setFechaDevolucionReal(ahora);

        mongo.updateFirst(Query.query(Criteria.where("_id").is(p.getLibroId())),
                new Update().inc("stockDisponible", 1), Libro.class);

        if (ahora.isAfter(p.getFechaVencimiento())) {
            p.setEstado(Enums.EstadoPrestamo.ENTREGADO_CON_RETRASO);
            // Cobra al menos 1 día si ya pasó la fecha/hora de vencimiento
            long dias = Math.max(1, Duration.between(p.getFechaVencimiento(), ahora).toDays());
            multaService.crearPorRetraso(p, (int) dias);
        } else {
            p.setEstado(Enums.EstadoPrestamo.ENTREGADO_A_TIEMPO);
        }

        if (hayDanio) {
            multaService.crearPorDanio(p);
        }
        return prestamos.save(p);
    }

    // ---- BÚSQUEDA / HISTORIAL ----
    public List<Prestamo> buscar(String estudianteId,
                                 String estudianteTexto,
                                 String categoria,
                                 String titulo,
                                 String estado,
                                 LocalDate desde,
                                 LocalDate hasta,
                                 LocalDate vencDesde,
                                 LocalDate vencHasta) {
        List<Criteria> filtros = new ArrayList<>();
        ZoneId zona = ZoneId.systemDefault();

        if (estudianteId != null && !estudianteId.isBlank()) {
            filtros.add(Criteria.where("estudianteId").is(estudianteId));
        }
        if (estudianteTexto != null && !estudianteTexto.isBlank()) {
            String regex = Pattern.quote(estudianteTexto.trim());
            filtros.add(new Criteria().orOperator(
                    Criteria.where("matricula").regex(regex, "i"),
                    Criteria.where("nombreEstudiante").regex(regex, "i")
            ));
        }
        if (categoria != null && !categoria.isBlank()) {
            filtros.add(Criteria.where("categoriaLibro").is(categoria.trim()));
        }
        if (titulo != null && !titulo.isBlank()) {
            filtros.add(Criteria.where("tituloLibro").regex(Pattern.quote(titulo.trim()), "i"));
        }
        if (estado != null && !estado.isBlank()) {
            try {
                Enums.EstadoPrestamo estadoEnum = Enums.EstadoPrestamo.valueOf(estado.trim().toUpperCase());
                filtros.add(Criteria.where("estado").is(estadoEnum));
            } catch (IllegalArgumentException e) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Estado de préstamo inválido: " + estado);
            }
        }
        if (desde != null || hasta != null) {
            Criteria cFecha = Criteria.where("fechaSolicitud");
            if (desde != null) cFecha.gte(desde.atStartOfDay(zona).toInstant());
            if (hasta != null) cFecha.lte(hasta.plusDays(1).atStartOfDay(zona).toInstant().minusNanos(1));
            filtros.add(cFecha);
        }
        if (vencDesde != null || vencHasta != null) {
            Criteria cVenc = Criteria.where("fechaVencimiento");
            if (vencDesde != null) cVenc.gte(vencDesde.atStartOfDay(zona).toInstant());
            if (vencHasta != null) cVenc.lte(vencHasta.plusDays(1).atStartOfDay(zona).toInstant().minusNanos(1));
            filtros.add(cVenc);
        }

        Query query = new Query();
        if (!filtros.isEmpty()) {
            query.addCriteria(new Criteria().andOperator(filtros));
        }
        query.with(Sort.by(Sort.Direction.DESC, "fechaSolicitud"));
        return mongo.find(query, Prestamo.class);
    }

    // ---- helpers ----
    private Prestamo obtener(String id, Enums.EstadoPrestamo esperado) {
        Prestamo p = prestamos.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Préstamo no encontrado"));
        if (p.getEstado() != esperado) {
            throw new ApiException(HttpStatus.CONFLICT, "El préstamo está en estado " + p.getEstado());
        }
        return p;
    }

    private LocalDate sumarDiasHabiles(LocalDate f, int n) {
        while (n > 0) {
            f = f.plusDays(1);
            if (f.getDayOfWeek() != DayOfWeek.SATURDAY && f.getDayOfWeek() != DayOfWeek.SUNDAY) {
                n--;
            }
        }
        return f;
    }
}