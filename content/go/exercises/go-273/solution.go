package main

func Responder(numero int, dato int, tics int) int {
    if numero == 1 {
        return dato
    }
    if numero == 2 {
        return tics
    }
    if numero == 3 {
        return (dato + 4095) / 4096
    }
    return -38
}