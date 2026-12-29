package main

func Marcador(local string, golesLocal int, visita string, golesVisita int) string {
    return fmt.Sprintf("%s %d - %d %s", local, golesLocal, golesVisita, visita)
}