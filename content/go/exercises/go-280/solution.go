package main

type Compu struct {
    A    int
    B    int
    Paso int
}

func Cambiar(c *Compu, fichas []Compu, sale int, entra int) {
    fichas[sale] = *c
    *c = fichas[entra]
}