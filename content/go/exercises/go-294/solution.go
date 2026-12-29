package main

func CambiosDePagina(direcciones []int) int {
    cambios := 0
    for i := 1; i < len(direcciones); i++ {
        if direcciones[i]>>12 != direcciones[i-1]>>12 {
            cambios++
        }
    }
    return cambios
}