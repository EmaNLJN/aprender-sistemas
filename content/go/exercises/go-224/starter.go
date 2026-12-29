package main

func Colarse(fila []int, lugar int, nuevo int) []int {
    resultado := fila[:lugar]
    resultado = append(resultado, nuevo)
    for i := lugar; i < len(fila); i++ {
        resultado = append(resultado, fila[i])
    }
    return resultado
}