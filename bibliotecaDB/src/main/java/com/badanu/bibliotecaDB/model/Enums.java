package com.badanu.bibliotecaDB.model;

public class Enums {
    public enum Rol { ESTUDIANTE, PRESTADOR, ADMIN }
    public enum EstadoPrestamo { EN_ESPERA, RECHAZADA, ACTIVO, ENTREGADO_A_TIEMPO, ENTREGADO_CON_RETRASO }
    public enum TipoMulta { RETRASO, DANIO, EXTRAVIO }
    public enum EstadoMulta { PENDIENTE, PAGADA }
}
