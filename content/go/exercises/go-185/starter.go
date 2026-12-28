package main

func Carteles(arbol []int, libro int) []int {
    leidos := []int{}
    lugar := 0
    for lugar < len(arbol) && arbol[lugar] != 0 {
        leidos = append(leidos, arbol[lugar])
        lugar = len(arbol) // ¿es tu libro? ¿y si no, para qué lado seguís?
    }
    return leidos
}