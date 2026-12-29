package main

func CuantosViajes(paginas int, adelanto int, usos []int) int {
    viajes := 0
    for range usos {
        viajes++ // ¿y si ya la habían traído?
    }
    return viajes
}