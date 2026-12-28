package main

func Aperturas(pagina int) int {
    desde := 1
    hasta := 200
    abro := (desde + hasta) / 2
    cuantas := 1
    for abro != pagina && cuantas < 200 {
        if abro < pagina {
            desde = abro + 1
        } else {
            hasta = abro - 1
        }
        abro = (desde + hasta) / 2
        cuantas = cuantas + 1
    }
    return cuantas
}