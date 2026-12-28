package main

func Distinta(mio []int, otro []int) (int, int) {
    lugar := 0
    comparaciones := 0
    for 2*lugar+1 < len(mio) {
        lugar = 2*lugar + 1 // ¿siempre por la izquierda?
        comparaciones = comparaciones + 1
    }
    return lugar - len(mio)/2, comparaciones
}