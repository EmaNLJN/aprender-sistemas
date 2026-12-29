package main

func Tesoro(casilleros []int, primero int) int {
    actual := primero
    if casilleros[actual] != 0 { // ¿una sola vez?
        actual = casilleros[actual]
    }
    return actual
}