package main

type Montacargas struct {
    Piso   int
    Ultimo int
}

func Nuevo(ultimo int) *Montacargas {
    return &Montacargas{}
}

func (m *Montacargas) Mover(pisos int) int {
    return m.Piso
}