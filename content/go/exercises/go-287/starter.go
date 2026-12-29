package main

func CambiarMes(fecha int, mes int) int {
    return fecha | mes<<5 // ¿y el mes que había?
}