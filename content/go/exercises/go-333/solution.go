package main

type Memoria struct {
    Casilleros []int
    Raiz       int
    Libres     []int
}

// Ya está hecha: entrega un marco libre, lleno de ceros, o 0 si no queda ninguno.
func PedirMarco(m *Memoria) int {
    if len(m.Libres) == 0 {
        return 0
    }
    marco := m.Libres[0]
    m.Libres = m.Libres[1:]
    for i := 0; i < 16; i++ {
        m.Casilleros[marco<<4|i] = 0
    }
    return marco
}

func Anotar(m *Memoria, pagina int, renglon int) bool {
    arriba := m.Raiz<<4 | pagina>>2
    if m.Casilleros[arriba] == 0 {
        nueva := PedirMarco(m)
        if nueva == 0 {
            return false
        }
        m.Casilleros[arriba] = nueva<<4 | 7
    }
    tabla := m.Casilleros[arriba] >> 4
    m.Casilleros[tabla<<4|pagina&3] = renglon
    return true
}

// Ya está hecha: ocho marcos de 16 casilleros. El mapa empieza en el marco 1.
// Los libres tienen restos de otros dueños: 99.
func Encender(libres []int) *Memoria {
    m := &Memoria{Casilleros: make([]int, 128), Raiz: 1, Libres: libres}
    for _, marco := range libres {
        for i := 0; i < 16; i++ {
            m.Casilleros[marco<<4|i] = 99
        }
    }
    return m
}