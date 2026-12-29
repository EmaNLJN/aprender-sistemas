package main

type Amigos struct {
    Cables []uint64
}

func HacerAmigos(a *Amigos, persona int) {
}

func AmigosEnComun(a *Amigos, b *Amigos) int {
    return 0
}

// Ya está hecha: arma la lista de amigos de una persona. La usan las pruebas.
func Con(personas []int) *Amigos {
    a := &Amigos{Cables: make([]uint64, 4)}
    for _, persona := range personas {
        HacerAmigos(a, persona)
    }
    return a
}