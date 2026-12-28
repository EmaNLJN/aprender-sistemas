package main

func MasLleno(socios []int, casilleros int) int {
    cuantos := make([]int, casilleros)
    for _, socio := range socios {
        casillero := socio % casilleros
        cuantos[casillero] = cuantos[casillero] + 1
    }
    peor := cuantos[0]
    for i := range casilleros {
        if cuantos[i] > peor {
            peor = cuantos[i]
        }
    }
    return peor
}