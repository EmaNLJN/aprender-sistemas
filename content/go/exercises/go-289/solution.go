package main

func Impares(numero int) int {
    respuesta := 0
    for numero != 0 {
        numero = numero & (numero - 1)
        respuesta = respuesta ^ 1
    }
    return respuesta
}

// Ya está hecha: agrega un cable al final, para que la cantidad de prendidos sea par.
func Proteger(numero int) int {
    return numero<<1 | Impares(numero)
}

// Ya está hecha: true si la cantidad de prendidos sigue siendo par.
func LlegoBien(mensaje int) bool {
    return Impares(mensaje) == 0
}