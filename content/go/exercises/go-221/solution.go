package main

func Regalar(notas []int) {
    for i := range notas {
        notas[i] = notas[i] + 1
    }
}