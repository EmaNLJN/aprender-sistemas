package main

type Alacena struct {
    Limpios []int
    Nuevos  int
}

func Pedir(a *Alacena) int {
    a.Nuevos++ // ¿y si hay limpios?
    return a.Nuevos - 1
}

func Soltar(a *Alacena, numero int) {
    // ¿Dónde lo dejamos?
}