package main

func Abiertos(tabla []int, socio int) int {
    lugar := socio % len(tabla)
    abiertos := 1
    for tabla[lugar] != 0 && tabla[lugar] != socio {
        lugar = (lugar + 1) % len(tabla)
        abiertos = abiertos + 1
    }
    return abiertos
}