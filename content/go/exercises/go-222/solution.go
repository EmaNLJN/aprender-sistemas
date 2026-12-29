package main

func Punto(memoria []int, comienzo int, ancho int, fila int, columna int) []int {
    lugar := comienzo + (fila*ancho+columna)*3
    return []int{memoria[lugar], memoria[lugar+1], memoria[lugar+2]}
}