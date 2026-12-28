package main

func CartelesNegros(izquierda []int, derecha []int, rojo []bool) int {
    negros := make([]int, len(rojo))
    for i := len(rojo) - 1; i >= 1; i-- {
        if rojo[i] && (rojo[izquierda[i]] || rojo[derecha[i]]) {
            return -1
        }
        if negros[izquierda[i]] != negros[derecha[i]] {
            return -1
        }
        negros[i] = negros[izquierda[i]]
        if !rojo[i] {
            negros[i] = negros[i] + 1
        }
    }
    return negros[1]
}