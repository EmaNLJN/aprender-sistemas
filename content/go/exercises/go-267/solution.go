package main

type Kernel struct {
    Tics     int
    Teclas   []int
    Cerrados int
    Avisos   int
}

func AtenderTimbre(k *Kernel, numero int, dato int) {
    if numero < 32 {
        k.Cerrados = k.Cerrados + 1
    }
    if numero == 32 {
        k.Tics = k.Tics + 1
    }
    if numero == 33 {
        k.Teclas = append(k.Teclas, dato)
    }
    if numero >= 32 && numero < 48 {
        k.Avisos = k.Avisos + 1
    }
}