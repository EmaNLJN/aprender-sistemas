package main

func Ofertar(ofertas []int, precio int) []int {
    ofertas = append(ofertas, precio)
    lugar := len(ofertas) - 1
    for lugar > 0 {
        lugar = 0 // ¿cuándo sube, y cuándo se queda?
    }
    return ofertas
}