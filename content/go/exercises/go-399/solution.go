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
    if hora < 9 || hora > 17 {
        return fmt.Errorf("a las %d: %w", hora, ErrCerrado)
    }
    if _, ocupado := a.Turnos[hora]; ocupado {
        return fmt.Errorf("a las %d: %w", hora, ErrOcupado)
    }
    a.Turnos[hora] = nombre
    return nil
}