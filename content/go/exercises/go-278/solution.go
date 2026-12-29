package main

func Pasar(estado string, pasa string) string {
    if estado == "listo" && pasa == "le toca" {
        return "corriendo"
    }
    if estado == "corriendo" && pasa == "pide" {
        return "esperando"
    }
    if estado == "corriendo" && pasa == "fin del turno" {
        return "listo"
    }
    if estado == "corriendo" && pasa == "termina" {
        return "terminado"
    }
    if estado == "esperando" && pasa == "llega" {
        return "listo"
    }
    return estado
}