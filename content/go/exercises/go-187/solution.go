package main

func Preguntas(llegadas []int) int {
    arbol := []int{}
    preguntas := 0
    for _, numero := range llegadas {
        lugar := 0
        for lugar < len(arbol) && arbol[lugar] != 0 {
            preguntas = preguntas + 1
            if numero < arbol[lugar] {
                lugar = 2*lugar + 1
            } else {
                lugar = 2*lugar + 2
            }
        }
        for len(arbol) <= lugar {
            arbol = append(arbol, 0)
        }
        arbol[lugar] = numero
    }
    return preguntas
}