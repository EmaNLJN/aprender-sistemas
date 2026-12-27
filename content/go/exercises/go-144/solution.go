package main

func Caja(ventas int, gastos int) int {
    var caja int = 100
    caja = caja + ventas
    caja = caja - gastos
    return caja
}