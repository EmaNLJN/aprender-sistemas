package main

func Espera(futuro []int, pagina int) int {
    for i, usada := range futuro {
        if usada == pagina {
            return i
        }
    }
    return len(futuro)
}

func LaMasLejana(memoria []int, futuro []int) int {
    elegida := memoria[0]
    for _, pagina := range memoria {
        if Espera(futuro, pagina) > Espera(futuro, elegida) {
            elegida = pagina
        }
    }
    return elegida
}