package main

func MasBarato(precios []int) int {
    mejor := precios[0]
    for _, precio := range precios {
        if precio < mejor {
            mejor = precio
        }
    }
    return mejor
}