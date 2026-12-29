package main

func Aprobados(notas []int) int {
    return ContarSi(notas, func(nota int) bool { return false })
}

func Recuperan(notas []int) int {
    return ContarSi(notas, func(nota int) bool { return false })
}

// Ya está hecha: cuenta cuántas notas cumplen la regla que le den.
func ContarSi(notas []int, regla func(int) bool) int {
    cuantas := 0
    for _, nota := range notas {
        if regla(nota) {
            cuantas++
        }
    }
    return cuantas
}