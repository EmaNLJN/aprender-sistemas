package main

func Goles(partidos []int) int {
    total := 0
    for goles := range partidos {
        total = total + goles
    }
    return total
}