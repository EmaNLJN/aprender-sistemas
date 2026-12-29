package main

func Puntaje(notas []int) int {
    total := 0
    for _, nota := range notas {
        total = total + nota
    }
    return total - slices.Max(notas) - slices.Min(notas)
}