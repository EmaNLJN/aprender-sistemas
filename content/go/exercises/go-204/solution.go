package main

func EnComun(una string, otra string) int {
    i := 0
    for i < len(una) && i < len(otra) && una[i] == otra[i] {
        i = i + 1
    }
    return i
}

func LetrasDelArbol(palabras []string) int {
    letras := len(palabras[0])
    for i := 1; i < len(palabras); i++ {
        letras = letras + len(palabras[i]) - EnComun(palabras[i-1], palabras[i])
    }
    return letras
}