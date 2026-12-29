package main

type Alacena struct {
    Limpios []int
    Nuevos  int
}

func Pedir(a *Alacena) int {
    if len(a.Limpios) > 0 {
        ultimo := len(a.Limpios) - 1
        numero := a.Limpios[ultimo]
        a.Limpios = a.Limpios[:ultimo]
        return numero
    }
    a.Nuevos++
    return a.Nuevos - 1
}

func Soltar(a *Alacena, numero int) {
    a.Limpios = append(a.Limpios, numero)
}