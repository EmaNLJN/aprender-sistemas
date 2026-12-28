package main

func Ampliar(tabla []int) []int {
    nueva := make([]int, len(tabla)*2)
    for _, socio := range tabla {
        if socio != 0 {
            lugar := socio % len(nueva)
            nueva[lugar] = socio // ¿y si ya hay alguien?
        }
    }
    return nueva
}