package main

type Auto struct {
    Litros     int
    KmPorLitro int
}

func (a Auto) Alcance() int {
    return a.Litros * a.KmPorLitro
}

func (a Auto) IdaYVuelta(distancia int) bool {
    return a.Alcance() >= distancia*2
}