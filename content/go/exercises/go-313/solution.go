package main

func CuantosMarcos(mapas [][]int) int {
    cuantos := 0
    vistos := map[int]bool{}
    for _, mapa := range mapas {
        for _, marco := range mapa {
            if marco != 0 && !vistos[marco] {
                vistos[marco] = true
                cuantos++
            }
        }
    }
    return cuantos
}