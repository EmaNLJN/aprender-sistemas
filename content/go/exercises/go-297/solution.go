package main

func LeerCon(memoria []int, base int, direccion int) int {
    marco := memoria[base+direccion>>4]
    if marco == 0 {
        return -1
    }
    return memoria[marco<<4|direccion&15]
}

// Ya está hecha: 64 casilleros. En el 16 y en el 24 empiezan los mapas de dos programas,
// y en los demás hay un 100 más el número del casillero. La usan las pruebas.
func Preparar() []int {
    memoria := []int{}
    for i := 0; i < 64; i++ {
        memoria = append(memoria, 100+i)
    }
    copy(memoria[16:], []int{3, 2, 0, 3})
    copy(memoria[24:], []int{2, 0})
    return memoria
}