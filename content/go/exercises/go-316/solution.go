package main

type Zona struct {
    Archivo    []int
    Compartida bool
    Propios    map[int]int
}

func Leer(z *Zona, i int) int {
    dato, cambiado := z.Propios[i]
    if cambiado {
        return dato
    }
    return z.Archivo[i]
}

func Escribir(z *Zona, i int, valor int) {
    if z.Compartida {
        z.Archivo[i] = valor
    } else {
        z.Propios[i] = valor
    }
}