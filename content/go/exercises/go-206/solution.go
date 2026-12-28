package main

func CuantosQuedan(padre []int, fin []bool, desde int) int {
    adentro := make([]bool, len(padre))
    adentro[desde] = true
    cuantos := 0
    for i := desde; i < len(padre); i++ {
        if adentro[padre[i]] {
            adentro[i] = true
        }
        if adentro[i] && fin[i] {
            cuantos = cuantos + 1
        }
    }
    return cuantos
}