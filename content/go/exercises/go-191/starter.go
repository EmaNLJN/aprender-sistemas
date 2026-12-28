package main

func Girar(izquierda []int, derecha []int, baja int) ([]int, []int) {
    sube := izquierda[baja]
    izquierda[baja] = sube // ¿qué dos flechas cambian, y en qué orden?
    return izquierda, derecha
}