package main

func Tesoro(casilleros []int, primero int) int {
    actual := primero
    for casilleros[actual] != 0 {
        actual = casilleros[actual]
    }
    return actual
}