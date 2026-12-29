package main

type Mmu struct {
    Mapa      []int
    Recuerdos map[int]int
}

// Entrega el marco de una página, o 0 si no está en ningún marco.
func Ubicar(m *Mmu, pagina int) int {
    marco, anotada := m.Recuerdos[pagina]
    if anotada {
        return marco
    }
    marco = m.Mapa[pagina]
    if marco != 0 {
        m.Recuerdos[pagina] = marco
    }
    return marco
}

// Ya está hecha: el kernel le consigue un marco a una página que no tenía.
func Traer(m *Mmu, pagina int, marco int) {
    m.Mapa[pagina] = marco
}

// Ya está hecha: una MMU sin recuerdos. La página 0 está en el marco 6, y la 1, en ninguno.
func Encender() *Mmu {
    return &Mmu{Mapa: []int{6, 0}, Recuerdos: map[int]int{}}
}