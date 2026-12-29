package main

func DiasPara(hoy time.Time, mes time.Month, dia int) int {
    cumple := time.Date(hoy.Year(), mes, dia, 0, 0, 0, 0, time.UTC)
    if cumple.Before(hoy) {
        cumple = time.Date(hoy.Year()+1, mes, dia, 0, 0, 0, 0, time.UTC)
    }
    return int(cumple.Sub(hoy).Hours() / 24)
}