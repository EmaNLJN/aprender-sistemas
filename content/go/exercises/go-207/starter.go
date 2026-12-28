package main

func Quedan(padre []int, fin []bool) int {
    hijos := make([]int, len(padre))
    for i := 1; i < len(padre); i++ {
        hijos[padre[i]] = hijos[padre[i]] + 1
    }
    cuantos := 0
    for i := 1; i < len(padre); i++ {
        if fin[i] { // ¿sólo por eso?
            cuantos = cuantos + 1
        }
    }
    return cuantos
}