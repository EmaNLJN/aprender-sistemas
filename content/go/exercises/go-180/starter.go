package main

func Totales(locales []int) []int {
    zonas := len(locales) - 1
    arbol := make([]int, zonas)
    for _, ventas := range locales {
        arbol = append(arbol, ventas)
    }
    for i := zonas - 1; i >= 0; i-- {
        arbol[i] = arbol[2*i+1] // ¿y el otro lado?
    }
    return arbol
}