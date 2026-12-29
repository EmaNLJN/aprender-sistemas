package main

func QuisoEscribir(nota int) bool {
    return nota&2 != 0
}

func FueUnPrograma(nota int) bool {
    return nota&4 != 0
}