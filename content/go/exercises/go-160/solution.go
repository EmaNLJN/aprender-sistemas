package main

func Goles(partidos []int) int {
    total := 0
    for _, goles := range partidos {
        total = total + goles
    }
    return total
}