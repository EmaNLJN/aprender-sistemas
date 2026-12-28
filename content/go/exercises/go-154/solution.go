package main

func Capas(dobleces int) int {
    capas := 1
    for i := 0; i < dobleces; i++ {
        capas = capas * 2
    }
    return capas
}