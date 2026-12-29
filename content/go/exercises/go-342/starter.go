package main

func EnClave(mensaje string, salto int) string {
    cifrado := ""
    for _, letra := range mensaje {
        cifrado = cifrado + string(letra)
    }
    return cifrado
}