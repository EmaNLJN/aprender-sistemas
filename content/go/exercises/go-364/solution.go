package main

func Tarifa(minutos int) int {
    switch {
    case minutos <= 15:
        return 0
    case minutos <= 60:
        return 1000
    case minutos <= 240:
        return 3000
    default:
        return 5000
    }
}