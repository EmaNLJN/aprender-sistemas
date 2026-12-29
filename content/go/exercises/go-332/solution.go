package main

type Cambio struct {
    Pagina int
    Dato   int
}

// Ya está hecha: cuántas páginas están sucias.
func Cuantas(sucias []bool) int {
    total := 0
    for _, sucia := range sucias {
        if sucia {
            total++
        }
    }
    return total
}

// Ya está hecha: lleva las páginas sucias, las deja limpias, y entrega cuántas llevó.
func Llevar(destino []int, memoria []int, sucias []bool) int {
    total := Cuantas(sucias)
    for pagina := range sucias {
        if sucias[pagina] {
            destino[pagina] = memoria[pagina]
            sucias[pagina] = false
        }
    }
    return total
}

func Mudar(memoria []int, rondas [][]Cambio, tope int) ([]int, int) {
    destino := make([]int, len(memoria))
    sucias := make([]bool, len(memoria))
    for pagina := range sucias {
        sucias[pagina] = true
    }
    for _, ronda := range rondas {
        if Cuantas(sucias) > tope {
            Llevar(destino, memoria, sucias)
            for _, cambio := range ronda {
                memoria[cambio.Pagina] = cambio.Dato
                sucias[cambio.Pagina] = true
            }
        }
    }
    pausa := Llevar(destino, memoria, sucias)
    return destino, pausa
}