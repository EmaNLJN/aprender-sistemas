package main

type Agenda struct {
    Turnos map[int]string
}

func (a *Agenda) Planilla(salida io.Writer) error {
    for _, hora := range slices.Sorted(maps.Keys(a.Turnos)) {
        if _, err := fmt.Fprintf(salida, "%d hs: %s\n", hora, a.Turnos[hora]); err != nil {
            return err
        }
    }
    _, err := fmt.Fprintf(salida, "quedan %d libres\n", 9-len(a.Turnos))
    return err
}