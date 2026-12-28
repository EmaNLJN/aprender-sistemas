package main

func Ampliar(tabla []int) []int {
    nueva := make([]int, len(tabla)*2)
    for _, socio := range tabla {
        if socio != 0 {
            lugar := socio % len(nueva)
            for nueva[lugar] != 0 {
                lugar = (lugar + 1) % len(nueva)
            }
            nueva[lugar] = socio
        }
    }
    return nueva
}