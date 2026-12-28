package main

func Aperturas(pagina int) int {
    desde := 1
    hasta := 200
    abro := (desde + hasta) / 2
    cuantas := 1
    for abro != pagina && cuantas < 200 {
        // ¿qué mitad queda afuera?
        abro = (desde + hasta) / 2
        cuantas = cuantas + 1
    }
    return cuantas
}