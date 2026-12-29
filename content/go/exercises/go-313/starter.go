package main

func CuantosMarcos(mapas [][]int) int {
    cuantos := 0
    for _, mapa := range mapas {
        for _, marco := range mapa {
            if marco != 0 {
                cuantos++ // ¿y si ya lo contamos?
            }
        }
    }
    return cuantos
}