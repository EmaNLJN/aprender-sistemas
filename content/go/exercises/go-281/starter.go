package main

type Llave struct {
    Quien int
    Fila  []int
}

func Tomar(l *Llave, programa int) bool {
    l.Quien = programa // ¿y si la tiene otro?
    return true
}

func Soltar(l *Llave) int {
    l.Quien = -1 // ¿y si hay fila?
    return -1
}