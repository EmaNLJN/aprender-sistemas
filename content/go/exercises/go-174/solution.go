package main

func Choques(socios []int) int {
    usado := make([]bool, 8)
    choques := 0
    for _, socio := range socios {
        casillero := socio % 8
        if usado[casillero] {
            choques = choques + 1
        }
        usado[casillero] = true
    }
    return choques
}