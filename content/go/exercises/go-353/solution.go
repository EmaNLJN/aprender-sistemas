package main

func Precio(precios map[string]int, producto string) int {
    precio, encontrado := precios[producto]
    if !encontrado {
        return -1
    }
    return precio
}