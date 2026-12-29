package main

type Maquina struct {
    Libres  int
    Globo   int
    Reserva int
}

func Inflar(m *Maquina, piden int) int {
    puede := m.Libres - m.Reserva
    if puede < 0 {
        puede = 0
    }
    if puede > piden {
        puede = piden
    }
    m.Libres = m.Libres - puede
    m.Globo = m.Globo + puede
    return puede
}

func Desinflar(m *Maquina, devuelven int) int {
    puede := m.Globo
    if puede > devuelven {
        puede = devuelven
    }
    m.Globo = m.Globo - puede
    m.Libres = m.Libres + puede
    return puede
}