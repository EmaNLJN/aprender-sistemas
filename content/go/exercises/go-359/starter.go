package main

type Auto struct {
    Litros     int
    KmPorLitro int
}

func (a Auto) Alcance() int {
    return 0
}

func (a Auto) IdaYVuelta(distancia int) bool {
    return false
}