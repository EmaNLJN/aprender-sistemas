package main

func GuardarCambios(renglones []int, memoria []int, disco []int) int {
    for i := range renglones {
        disco[i] = memoria[i] // ¿todas, siempre?
    }
    return len(renglones)
}