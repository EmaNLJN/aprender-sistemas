package main

var ErrCerrado = errors.New("está cerrado")
var ErrOcupado = errors.New("ya está ocupado")

type Agenda struct {
    Turnos map[int]string
}

func Nueva() *Agenda {
    return &Agenda{Turnos: map[int]string{}}
}

func (a *Agenda) Anotar(hora int, nombre string) error {
    a.Turnos[hora] = nombre
    return nil
}