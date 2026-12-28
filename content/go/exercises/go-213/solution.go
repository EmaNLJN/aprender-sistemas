package main

func Sellar(anterior int, dato int) int {
    return (anterior*31 + dato) % 1009
}

func Buenas(anterior []int, datos []int) int {
    esperada := 0
    cuantas := 0
    for cuantas < len(datos) && anterior[cuantas] == esperada {
        esperada = Sellar(anterior[cuantas], datos[cuantas])
        cuantas = cuantas + 1
    }
    return cuantas
}