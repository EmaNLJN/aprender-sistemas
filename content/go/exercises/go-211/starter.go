package main

func Juntar(a int, b int) int {
    return (a*31 + b) % 1009
}

func Comprobar(huella int, lugar int, vecinas []int, raiz int) bool {
    actual := huella
    for _, vecina := range vecinas {
        actual = Juntar(actual, vecina) // ¿siempre va a la derecha?
    }
    return actual == raiz
}