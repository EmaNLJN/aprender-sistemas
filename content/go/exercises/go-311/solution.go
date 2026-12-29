package main

func GuardarCambios(renglones []int, memoria []int, disco []int) int {
    cuantas := 0
    for i := range renglones {
        if renglones[i]&64 != 0 {
            renglones[i] = renglones[i] &^ 64
            disco[i] = memoria[i]
            cuantas++
        }
    }
    return cuantas
}