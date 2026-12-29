package main

type Amigos struct {
    Cables []uint64
}

func HacerAmigos(a *Amigos, persona int) {
    a.Cables[persona/64] = a.Cables[persona/64] | 1<<(persona%64)
}

func AmigosEnComun(a *Amigos, b *Amigos) int {
    cuantas := 0
    for i := range a.Cables {
        x := a.Cables[i] & b.Cables[i]
        for x != 0 {
            x = x & (x - 1)
            cuantas++
        }
    }
    return cuantas
}

// Ya está hecha: arma la lista de amigos de una persona. La usan las pruebas.
func Con(personas []int) *Amigos {
    a := &Amigos{Cables: make([]uint64, 4)}
    for _, persona := range personas {
        HacerAmigos(a, persona)
    }
    return a
}