package main

type Estado int

const (
    Cerrado Estado = iota
    Abierto
)

type Evento int

const (
    Boleto Evento = iota
    Empujon
)

type Molinete struct {
    Estado    Estado
    Pasajeros int
    DeMas     int
}

func (m *Molinete) Recibir(evento Evento) {
    switch {
    case m.Estado == Cerrado && evento == Boleto:
        m.Estado = Abierto
    case m.Estado == Abierto && evento == Empujon:
        m.Pasajeros++
        m.Estado = Cerrado
    case m.Estado == Abierto && evento == Boleto:
        m.DeMas++
    }
}