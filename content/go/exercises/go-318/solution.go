package main

func MenosUsada(veces []int) int {
    elegido := 0
    for i := range veces {
        if veces[i] < veces[elegido] {
            elegido = i
        }
    }
    return elegido
}