package main

func Copias(figuritas int) int {
    lugares := 1
    copias := 0
    for guardadas := range figuritas {
        if guardadas == lugares {
            copias = copias + guardadas
            lugares = lugares * 2
        }
    }
    return copias
}