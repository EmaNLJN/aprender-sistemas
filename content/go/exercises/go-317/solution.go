package main

func CuantosViajes(paginas int, adelanto int, usos []int) int {
    viajes := 0
    traidas := make([]bool, paginas)
    for _, pagina := range usos {
        if !traidas[pagina] {
            viajes++
            for i := pagina; i < pagina+adelanto && i < paginas; i++ {
                traidas[i] = true
            }
        }
    }
    return viajes
}