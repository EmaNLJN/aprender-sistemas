package main

func Carteles(arbol []int, libro int) []int {
    leidos := []int{}
    lugar := 0
    for lugar < len(arbol) && arbol[lugar] != 0 {
        leidos = append(leidos, arbol[lugar])
        if arbol[lugar] == libro {
            return leidos
        }
        if libro < arbol[lugar] {
            lugar = 2*lugar + 1
        } else {
            lugar = 2*lugar + 2
        }
    }
    return leidos
}