package main

func Impares(numero int) int {
    return 0 // ¿siempre es par?
}

// Ya está hecha: agrega un cable al final, para que la cantidad de prendidos sea par.
func Proteger(numero int) int {
    return numero<<1 | Impares(numero)
}

// Ya está hecha: true si la cantidad de prendidos sigue siendo par.
func LlegoBien(mensaje int) bool {
    return Impares(mensaje) == 0
}