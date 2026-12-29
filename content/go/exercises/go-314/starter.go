package main

type Reserva struct {
    Usado     int
    Prometido int
    Viajes    int
}

func Pedir(r *Reserva, casilleros int) int {
    empieza := r.Usado
    r.Usado = r.Usado + casilleros
    // ¿Alcanza con lo que ya prometió el kernel?
    return empieza
}