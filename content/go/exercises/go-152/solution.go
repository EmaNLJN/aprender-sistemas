package main

func Plato(dia int) string {
    switch dia {
    case 1:
        return "guiso"
    case 3:
        return "tarta"
    case 5:
        return "pescado"
    default:
        return "cerrado"
    }
}