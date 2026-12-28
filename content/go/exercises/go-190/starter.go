package main

func Desparejos(izquierda []int, derecha []int, altura []int) []int {
    quienes := []int{}
    for i := 1; i < len(altura); i++ {
        diferencia := altura[izquierda[i]] - altura[derecha[i]]
        if diferencia < 0 {
            diferencia = -diferencia
        }
        if diferencia >= 1 {
            quienes = append(quienes, i)
        }
    }
    return quienes
}