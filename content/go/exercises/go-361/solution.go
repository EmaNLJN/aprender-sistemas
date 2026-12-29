package main

type Montacargas struct {
    Piso   int
    Ultimo int
}

func Nuevo(ultimo int) *Montacargas {
    return &Montacargas{Ultimo: ultimo}
}

func (m *Montacargas) Mover(pisos int) int {
    m.Piso = m.Piso + pisos
    if m.Piso > m.Ultimo {
        m.Piso = m.Ultimo
    }
    if m.Piso < 0 {
        m.Piso = 0
    }
    return m.Piso
}