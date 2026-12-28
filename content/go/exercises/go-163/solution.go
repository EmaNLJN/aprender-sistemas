package main

func PorAbajo(pila []int, silla int) []int {
    nueva := []int{silla}
    for _, otra := range pila {
        nueva = append(nueva, otra)
    }
    return nueva
}