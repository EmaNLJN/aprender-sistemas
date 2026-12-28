package main

func Paradas(caminos []int, destino int) int {
    lugar := 0
    paradas := 0
    for nivel := 3; nivel >= 1; nivel-- {
        for piso := lugar + 1; piso <= destino; piso++ {
            lugar = piso // ¿para en todos?
            paradas = paradas + 1
        }
    }
    return paradas
}