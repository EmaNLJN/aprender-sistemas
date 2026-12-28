package main

func Girar(izquierda []int, derecha []int, baja int) ([]int, []int) {
    sube := izquierda[baja]
    izquierda[baja] = derecha[sube]
    derecha[sube] = baja
    return izquierda, derecha
}