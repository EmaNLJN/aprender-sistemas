package main

type Mmu struct {
    Mapa      []int
    Recuerdos map[int]int
    Caminatas int
}

func Usar(m *Mmu, pagina int, escribe bool) int {
    renglon, anotado := m.Recuerdos[pagina]
    if !anotado || (escribe && renglon&64 == 0) {
        m.Caminatas++
        renglon = m.Mapa[pagina]
        if escribe {
            renglon = renglon | 64
        }
        m.Mapa[pagina] = renglon
        m.Recuerdos[pagina] = renglon
    }
    return renglon >> 8
}

// Ya está hecha: cuántas páginas hay que guardar en el disco, según el mapa.
func PorGuardar(m *Mmu) int {
    cuantas := 0
    for _, renglon := range m.Mapa {
        if renglon&64 != 0 {
            cuantas++
        }
    }
    return cuantas
}

// Ya está hecha: tres páginas, en los marcos 2, 5 y 9. Nadie las escribió todavía.
func Encender() *Mmu {
    return &Mmu{Mapa: []int{0x207, 0x507, 0x907}, Recuerdos: map[int]int{}}
}