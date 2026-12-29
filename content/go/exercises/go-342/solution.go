package main

func EnClave(mensaje string, salto int) string {
    cifrado := ""
    for _, letra := range mensaje {
        if letra >= 'a' && letra <= 'z' {
            letra = 'a' + (letra-'a'+rune(salto))%26
        }
        cifrado = cifrado + string(letra)
    }
    return cifrado
}