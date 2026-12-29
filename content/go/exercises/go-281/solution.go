package main

type Llave struct {
    Quien int
    Fila  []int
}

func Tomar(l *Llave, programa int) bool {
    if l.Quien != -1 {
        l.Fila = append(l.Fila, programa)
        return false
    }
    l.Quien = programa
    return true
}

func Soltar(l *Llave) int {
    if len(l.Fila) > 0 {
        primero := l.Fila[0]
        l.Fila = l.Fila[1:]
        l.Quien = primero
        return primero
    }
    l.Quien = -1
    return -1
}