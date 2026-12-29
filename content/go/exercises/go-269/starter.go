package main

func EnQueMarco(mapas [][]int, pagina int) int {
    return mapas[0][pagina%4] // ¿siempre el primer pedazo?
}