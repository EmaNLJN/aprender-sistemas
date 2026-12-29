package main

func NuevaCaja() func() int {
    numero := 0
    return func() int {
        numero++
        return numero
    }
}