package main

func Traducir(casilleros []int, raiz int, direccion int) int {
    arriba := casilleros[raiz<<4|direccion>>6]
    if arriba&1 == 0 {
        return -1
    }
    if arriba&8 != 0 {
        return arriba>>4<<4 | direccion&63
    }
    abajo := casilleros[arriba>>4<<4|direccion>>4&3]
    if abajo&1 == 0 {
        return -1
    }
    return abajo>>4<<4 | direccion&15
}

// Ya está hecha: un mapa empieza en el marco 1, y tiene una tabla en el 3.
// El de otro programa empieza en el 2. En el 4 quedaron restos.
func Edificio() []int {
    casilleros := make([]int, 256)
    copy(casilleros[16:], []int{0x37, 0x48, 0x8f, 0x8f})
    copy(casilleros[32:], []int{0x49, 0x37})
    copy(casilleros[48:], []int{0x57, 0, 0x67, 0x70})
    copy(casilleros[64:], []int{0x27, 0x27, 0x27, 0x27})
    return casilleros
}