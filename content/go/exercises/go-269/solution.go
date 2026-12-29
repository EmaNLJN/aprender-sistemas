package main

func EnQueMarco(mapas [][]int, pagina int) int {
    pedazo := pagina / 4
    lugar := pagina % 4
    if pedazo >= len(mapas) || len(mapas[pedazo]) == 0 {
        return -1
    }
    return mapas[pedazo][lugar]
}