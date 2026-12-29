package main

type Reserva struct {
    Usado     int
    Prometido int
    Viajes    int
}

func Pedir(r *Reserva, casilleros int) int {
    empieza := r.Usado
    r.Usado = r.Usado + casilleros
    if r.Usado > r.Prometido {
        r.Viajes++
        for r.Prometido < r.Usado {
            r.Prometido = r.Prometido + 4096
        }
    }
    return empieza
}