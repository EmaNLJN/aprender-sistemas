package main

func LecturasTotales(direcciones []int) int {
    total := 0
    ultima := -1
    for _, direccion := range direcciones {
        if direccion>>12 == ultima {
            total = total + 1
        } else {
            total = total + 5
            ultima = direccion >> 12
        }
    }
    return total
}