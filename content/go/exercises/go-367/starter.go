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
    if evento == Boleto {
        m.Estado = Abierto
    }
}