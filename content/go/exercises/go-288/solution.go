package main

func Cifrar(mensaje []int, llave []int) []int {
    cifrado := []int{}
    for i := range mensaje {
        cifrado = append(cifrado, mensaje[i]^llave[i%len(llave)])
    }
    return cifrado
}