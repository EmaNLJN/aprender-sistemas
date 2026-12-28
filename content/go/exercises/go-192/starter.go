package main

func CartelesNegros(izquierda []int, derecha []int, rojo []bool) int {
    negros := make([]int, len(rojo))
    for i := len(rojo) - 1; i >= 1; i-- {
        // ¿se cumplen las dos reglas en este cartel?
        negros[i] = negros[izquierda[i]]
        if !rojo[i] {
            negros[i] = negros[i] + 1
        }
    }
    return negros[1]
}