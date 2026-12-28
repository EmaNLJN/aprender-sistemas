package main

func Lugar(casas []int, numero int) int {
    desde := 0
    hasta := len(casas)
    for desde < hasta {
        medio := (desde + hasta) / 2
        if casas[medio] == numero {
            return medio
        }
        if casas[medio] < numero {
            desde = medio + 1
        } else {
            hasta = medio - 1
        }
    }
    return -1
}