package main

func LeerContando(memoria []int, base int, direccion int) (int, int) {
    tabla := memoria[base+(direccion>>6&3)]
    if tabla == 0 {
        return -1, 1
    }
    marco := memoria[tabla+(direccion>>4&3)]
    if marco == 0 {
        return -1, 2
    }
    return memoria[marco+(direccion&15)], 3
}

// Ya está hecha: 64 casilleros. La tabla del primer piso empieza en el 16, y las del segundo,
// en el 24 y en el 28. En los demás hay un 100 más el número del casillero.
func MemoriaChica() []int {
    memoria := []int{}
    for i := 0; i < 64; i++ {
        memoria = append(memoria, 100+i)
    }
    copy(memoria[16:], []int{0, 24, 28, 0})
    copy(memoria[24:], []int{0, 0, 48, 0})
    copy(memoria[28:], []int{0, 0, 0, 32})
    return memoria
}