package main

func Colarse(fila []int, lugar int, nuevo int) []int {
    resultado := []int{}
    for i := 0; i < lugar; i++ {
        resultado = append(resultado, fila[i])
    }
    resultado = append(resultado, nuevo)
    for i := lugar; i < len(fila); i++ {
        resultado = append(resultado, fila[i])
    }
    return resultado
}