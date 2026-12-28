package main

func Juntar(a int, b int) int {
    return (a*31 + b) % 1009
}

func Comprobar(huella int, lugar int, vecinas []int, raiz int) bool {
    actual := huella
    for _, vecina := range vecinas {
        if lugar%2 == 0 {
            actual = Juntar(actual, vecina)
        } else {
            actual = Juntar(vecina, actual)
        }
        lugar = lugar / 2
    }
    return actual == raiz
}