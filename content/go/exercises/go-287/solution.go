package main

func CambiarMes(fecha int, mes int) int {
    return fecha&^(15<<5) | mes<<5
}