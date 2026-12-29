package main

var numero = 0

func NuevaCaja() func() int {
    return func() int {
        numero++
        return numero
    }
}