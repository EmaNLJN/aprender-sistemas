package main

func Juntar(a int, b int) int {
    return (a*31 + b) % 1009
}

func RaizConUna(huella int, lugar int, niveles int) int {
    actual := huella
    vacia := 1
    for range niveles {
        actual = Juntar(actual, vacia) // ¿siempre a la derecha? ¿siempre 1?
    }
    return actual
}