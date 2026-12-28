package main

func EnVano(cajones []int, ficha int) int {
    abiertos := 0
    for abiertos < len(cajones) && cajones[abiertos] != ficha {
        abiertos = abiertos + 1
    }
    return abiertos
}