package main

func PesoDelMapa(cablesDireccion int, cablesLugar int) int {
    return (1 << (cablesDireccion - cablesLugar)) * 8
}