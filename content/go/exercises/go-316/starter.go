package main

type Zona struct {
    Archivo    []int
    Compartida bool
    Propios    map[int]int
}

func Leer(z *Zona, i int) int {
    return z.Archivo[i]
}

func Escribir(z *Zona, i int, valor int) {
    z.Archivo[i] = valor // ¿siempre al original?
}