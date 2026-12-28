package main

func Ofertar(ofertas []int, precio int) []int {
    ofertas = append(ofertas, precio)
    lugar := len(ofertas) - 1
    for lugar > 0 && ofertas[lugar] < ofertas[(lugar-1)/2] {
        arriba := (lugar - 1) / 2
        ofertas[lugar], ofertas[arriba] = ofertas[arriba], ofertas[lugar]
        lugar = arriba
    }
    return ofertas
}