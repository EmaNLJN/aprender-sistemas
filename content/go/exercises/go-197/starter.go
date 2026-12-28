package main

func Paradas(caminos []int, destino int) int {
    lugar := 0
    paradas := 0
    for nivel := 3; nivel >= 1; nivel-- {
        for piso := lugar + 1; piso <= destino; piso++ {
            if caminos[piso] >= nivel {
                lugar = piso
                paradas = paradas + 1
            }
        }
    }
    return paradas
}

func PeorViaje(caminos []int) int {
    peor := 0
    peor = Paradas(caminos, len(caminos)-1) // ¿y los demás pisos?
    return peor
}