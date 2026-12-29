package main

func Inicial(nombre string) string {
    letras := []rune(nombre)
    return string(letras[:1])
}