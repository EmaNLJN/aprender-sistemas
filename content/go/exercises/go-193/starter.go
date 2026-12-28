package main

func Subir(destino int) int {
    lugar := 0
    paradas := 0
    // ¿hasta dónde sirve el ascensor?
    for lugar < destino {
        lugar = lugar + 1
        paradas = paradas + 1
    }
    return paradas
}