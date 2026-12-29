package main

type Procesador struct {
    Abierto  bool
    Fallas   int
    Lecturas int
}

// Ya está hecha: el kernel lee un casillero de un programa. Si no abrió antes, es una falla.
func LeerDelPrograma(p *Procesador, casilleros []int, i int) int {
    if !p.Abierto {
        p.Fallas++
        return 0
    }
    p.Lecturas++
    return casilleros[i]
}

func CopiarDelPrograma(p *Procesador, casilleros []int, cuantos int) []int {
    if cuantos > len(casilleros) {
        return []int{}
    }
    copia := []int{}
    p.Abierto = true
    for i := 0; i < cuantos; i++ {
        copia = append(copia, LeerDelPrograma(p, casilleros, i))
    }
    p.Abierto = false
    return copia
}