package main

func CuantosQuedan(padre []int, fin []bool, desde int) int {
    adentro := make([]bool, len(padre))
    adentro[desde] = true
    cuantos := 0
    for i := desde; i < len(padre); i++ {
        if fin[i] { // ¿y si no cuelga de la que se escribió?
            cuantos = cuantos + 1
        }
    }
    return cuantos
}