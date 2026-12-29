package main

func LeerEn(memoria []int, direccion []int) int {
    casillero := 0
    peso := 1
    for _, cable := range direccion {
        casillero = casillero + cable*peso
        peso = peso * 2
    }
    return memoria[casillero]
}