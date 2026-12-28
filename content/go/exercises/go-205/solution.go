package main

func Esta(letra string, padre []int, fin []bool, palabra string) bool {
    nodo := 0
    for i := 0; i < len(palabra); i++ {
        proximo := 0
        for j := 1; j < len(letra); j++ {
            if padre[j] == nodo && letra[j] == palabra[i] {
                proximo = j
            }
        }
        if proximo == 0 {
            return false
        }
        nodo = proximo
    }
    return fin[nodo]
}