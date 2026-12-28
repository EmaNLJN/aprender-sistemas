package main

func Juntar(a int, b int) int {
    return (a*31 + b) % 1009
}

func RaizConUna(huella int, lugar int, niveles int) int {
    actual := huella
    vacia := 1
    for range niveles {
        if lugar%2 == 0 {
            actual = Juntar(actual, vacia)
        } else {
            actual = Juntar(vacia, actual)
        }
        vacia = Juntar(vacia, vacia)
        lugar = lugar / 2
    }
    return actual
}