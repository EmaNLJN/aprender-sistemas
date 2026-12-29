package main

type Acceso struct {
    Escribe  bool
    Ejecuta  bool
    Programa bool
}

func SePermite(renglon int, a Acceso) bool {
    return true // pase, pase
}

func Nota(renglon int, a Acceso) int {
    return 0
}