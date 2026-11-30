package com.badanu.bibliotecaDB.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

public class ApiException extends RuntimeException{
    @Getter
    private final HttpStatus status;
    public ApiException(HttpStatus s, String msg) { super(msg); this.status = s; }
}
