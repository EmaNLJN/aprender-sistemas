package main

type Vagon struct {
    Pasajeros int
    Siguiente *Vagon
}

func Pasajeros(primero *Vagon) int {
    total := 0
    v := primero
    for v != nil {
        total = total + v.Pasajeros
        v = v.Siguiente
    }
    return total
}