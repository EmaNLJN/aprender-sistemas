package main

func Alturas(izquierda []int, derecha []int) []int {
    altura := make([]int, len(izquierda))
    for i := len(izquierda) - 1; i >= 1; i-- {
        deIzquierda := altura[izquierda[i]]
        deDerecha := altura[derecha[i]]
        if deIzquierda > deDerecha {
            altura[i] = deIzquierda + 1
        } else {
            altura[i] = deDerecha + 1
        }
    }
    return altura
}