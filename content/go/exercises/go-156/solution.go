package main

func Horas(bateria int) int {
    horas := 0
    for bateria > 20 {
        bateria = bateria - 15
        horas = horas + 1
    }
    return horas
}