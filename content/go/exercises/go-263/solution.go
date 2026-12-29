package main

func Asomarse(llegada int, intervalo int) (int, int) {
    minuto := 0
    veces := 0
    for minuto < llegada {
        minuto = minuto + intervalo
        veces = veces + 1
    }
    return veces, minuto - llegada
}