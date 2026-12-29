package main

func AQuienSacar(ultimaVez []int, fijos []bool) int {
    elegido := 0
    for i := range ultimaVez {
        if !fijos[i] && ultimaVez[i] < ultimaVez[elegido] {
            elegido = i
        }
    }
    return elegido
}