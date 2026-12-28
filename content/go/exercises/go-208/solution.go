package main

func Huella(datos []int) int {
    huella := 7
    for _, dato := range datos {
        huella = (huella*31 + dato) % 1009
    }
    return huella
}