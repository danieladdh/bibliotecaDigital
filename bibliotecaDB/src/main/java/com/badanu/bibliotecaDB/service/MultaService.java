package com.badanu.bibliotecaDB.service;

import com.badanu.bibliotecaDB.exception.ApiException;
import com.badanu.bibliotecaDB.model.Enums.EstadoMulta;
import com.badanu.bibliotecaDB.model.Enums.TipoMulta;
import com.badanu.bibliotecaDB.model.Multa;
import com.badanu.bibliotecaDB.model.Prestamo;
import com.badanu.bibliotecaDB.repository.MultaRepository;
import com.badanu.bibliotecaDB.repository.PrestamoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Objects;

@Service
@RequiredArgsConstructor
public class MultaService {

    private static final int TARIFA_DIA = 10;    // MXN por día de retraso
    private static final int CARGO_DANIO = 100;  // MXN por daño

    private final MultaRepository repo;
    private final PrestamoRepository prestamos;

    public Multa crearManual(String prestamoId, TipoMulta tipo, int monto, String motivo) {
        if (monto <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El monto debe ser mayor a 0");
        }
        Prestamo prestamo = prestamos.findById(prestamoId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Préstamo no encontrado"));
        return repo.save(base(prestamo, tipo, monto, 0, motivo.trim()));
    }

    public Multa crearPorRetraso(Prestamo p, int dias) {
        if (dias <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Los días de retraso deben ser mayores a 0");
        }
        return repo.save(base(p, TipoMulta.RETRASO, dias * TARIFA_DIA, dias,
                "Retraso de " + dias + " día(s)"));
    }

    public Multa crearPorDanio(Prestamo p) {
        return repo.save(base(p, TipoMulta.DANIO, CARGO_DANIO, 0, "Daño físico al libro"));
    }

    public Multa pagar(String multaId, String estudianteId) {
        Multa m = repo.findById(multaId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Multa no encontrada"));
        if (!Objects.equals(m.getEstudianteId(), estudianteId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "No es tu multa");
        }
        if (m.getEstado() == EstadoMulta.PAGADA) {
            throw new ApiException(HttpStatus.CONFLICT, "Ya está pagada");
        }
        m.setEstado(EstadoMulta.PAGADA);   // pago simulado
        m.setFechaPago(Instant.now());
        return repo.save(m);
    }

    public List<Multa> porEstudiante(String estudianteId) {
        return repo.findByEstudianteId(estudianteId);
    }

    public List<Multa> listar(String matricula) {
        return (matricula == null || matricula.isBlank())
                ? repo.findAll()
                : repo.findByMatricula(matricula.trim());
    }

    private Multa base(Prestamo p, TipoMulta tipo, int monto, int dias, String motivo) {
        Multa m = new Multa();
        m.setPrestamoId(p.getId());
        m.setEstudianteId(p.getEstudianteId());
        m.setMatricula(p.getMatricula());
        m.setTipo(tipo);
        m.setMonto(monto);
        m.setDiasRetraso(dias);
        m.setMotivo(motivo);
        m.setEstado(EstadoMulta.PENDIENTE);
        m.setFechaCreacion(Instant.now());
        return m;
    }
}