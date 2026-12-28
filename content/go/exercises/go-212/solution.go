package main

func Distinta(mio []int, otro []int) (int, int) {
    lugar := 0
    comparaciones := 0
    for 2*lugar+1 < len(mio) {
        if mio[2*lugar+1] != otro[2*lugar+1] {
            lugar = 2*lugar + 1
        } else {
            lugar = 2*lugar + 2
        }
        comparaciones = comparaciones + 1
    }
    return lugar - len(mio)/2, comparaciones
}