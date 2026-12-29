package main

type Kernel struct {
    Tics     int
    Teclas   []int
    Cerrados int
    Avisos   int
}

func AtenderTimbre(k *Kernel, numero int, dato int) {
    if numero == 32 {
        k.Tics = k.Tics + 1
    }
    // ¿y los demás? ¿y los avisos?
}