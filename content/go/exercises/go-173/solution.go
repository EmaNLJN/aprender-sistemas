package main

func Vinieron(numeros []int) int {
    presente := make([]bool, 10)
    vinieron := 0
    for _, numero := range numeros {
        if !presente[numero] {
            vinieron = vinieron + 1
            presente[numero] = true
        }
    }
    return vinieron
}