package com.badanu.bibliotecaDB.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Data
@Document("usuarios")
public class Usuario {
    @Id
    private String id;

    @Indexed(unique = true)
    private String matricula; // matrícula o código

    private String nombre;

    @JsonIgnore // Evita que el hash de la contraseña se envíe en las respuestas JSON
    private String password;

    private Enums.Rol rol;
    private boolean activo = true;
}