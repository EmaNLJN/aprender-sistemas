package main

func Preguntas(llegadas []int) int {
    arbol := []int{}
    preguntas := 0
    for _, numero := range llegadas {
        lugar := 0
        // ¿con cuántos se cruza hasta encontrar un lugar vacío?
        for len(arbol) <= lugar {
            arbol = append(arbol, 0)
        }
        arbol[lugar] = numero
    }
    return preguntas
}