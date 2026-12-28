package main

func Partidos(equipos int) int {
    total := 0
    for rivales := range equipos {
        total = total + rivales
    }
    return total
}