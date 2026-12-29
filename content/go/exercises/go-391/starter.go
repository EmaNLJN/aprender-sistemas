package main

func DiasPara(hoy time.Time, mes time.Month, dia int) int {
    cumple := time.Date(hoy.Year(), mes, dia, 0, 0, 0, 0, time.UTC)
    if cumple == hoy {
        return 0
    }
    return -1
}