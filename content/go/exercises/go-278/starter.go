package main

func Pasar(estado string, pasa string) string {
    if estado == "listo" && pasa == "le toca" {
        return "corriendo"
    }
    return estado // ¿y los otros cambios?
}