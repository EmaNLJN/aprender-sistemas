package main

func Subir(destino int) int {
    lugar := 0
    paradas := 0
    for lugar+5 <= destino {
        lugar = lugar + 5
        paradas = paradas + 1
    }
    for lugar < destino {
        lugar = lugar + 1
        paradas = paradas + 1
    }
    return paradas
}