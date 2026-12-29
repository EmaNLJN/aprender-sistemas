package main

func RenglonDe(direccion int, piso int) int {
    return direccion >> 12 & 511 // ¿y los otros pisos?
}