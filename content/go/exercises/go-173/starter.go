package main

func Vinieron(numeros []int) int {
    presente := make([]bool, 10)
    vinieron := 0
    for _, numero := range numeros {
        vinieron = vinieron + 1 // ¿y si ya se había anotado?
        presente[numero] = true
    }
    return vinieron
}