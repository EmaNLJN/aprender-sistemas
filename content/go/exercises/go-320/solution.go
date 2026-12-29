package main

func AQuienSacar(ultimaVez []int, fijos []bool) int {
    elegido := -1
    for i := range ultimaVez {
        if !fijos[i] && (elegido == -1 || ultimaVez[i] < ultimaVez[elegido]) {
            elegido = i
        }
    }
    return elegido
}