package main

type Compu struct {
    A    int
    B    int
    Paso int
}

func Cambiar(c *Compu, fichas []Compu, sale int, entra int) {
    *c = fichas[entra]
    fichas[sale] = *c
}