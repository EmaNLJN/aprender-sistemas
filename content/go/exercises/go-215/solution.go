package main

func Puertas(cuenta int, pisos int) []int {
    puertas := make([]int, pisos)
    queda := cuenta
    for i := pisos - 1; i >= 0; i-- {
        puertas[i] = queda % 16
        queda = queda / 16
    }
    return puertas
}