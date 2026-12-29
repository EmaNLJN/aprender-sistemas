package main

type Agenda struct {
    Turnos map[int]string
}

func (a *Agenda) Planilla(salida io.Writer) error {
    for range slices.Sorted(maps.Keys(a.Turnos)) {
    }
    _, err := fmt.Fprintf(salida, "quedan %d libres\n", 9)
    return err
}