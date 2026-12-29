package main

type Maquina struct {
    Mapa      []int
    Recuerdos map[int]int
    Memoria   []int
    Disco     []int
    Libres    []int
    Viajes    int
}

func Sacar(m *Maquina, pagina int) {
    renglon := m.Mapa[pagina]
    if renglon&1 == 0 {
        return
    }
    m.Mapa[pagina] = 0
    delete(m.Recuerdos, pagina)
    marco := renglon >> 8
    if renglon&64 != 0 {
        m.Disco[pagina] = m.Memoria[marco]
        m.Viajes++
    }
    m.Libres = append(m.Libres, marco)
}

// Ya está hecha: tres páginas en los marcos 1, 2 y 3. La 0 y la 2 cambiaron desde la última copia.
// La 3 no está: en su renglón quedaron restos.
func Encender() *Maquina {
    return &Maquina{
        Mapa:      []int{0x147, 0x207, 0x347, 0x240},
        Recuerdos: map[int]int{0: 0x147, 1: 0x207},
        Memoria:   []int{0, 50, 60, 70},
        Disco:     []int{5, 60, 70, 80},
        Libres:    []int{},
    }
}