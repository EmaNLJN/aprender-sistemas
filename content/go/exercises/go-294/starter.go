package main

func CambiosDePagina(direcciones []int) int {
    if len(direcciones) == 0 {
        return 0
    }
    return len(direcciones) - 1 // ¿cambia siempre?
}