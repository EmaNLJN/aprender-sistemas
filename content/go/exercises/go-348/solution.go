package main

func Puesto(fila []string, nombre string) int {
    return slices.Index(fila, nombre) + 1
}