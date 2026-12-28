package main

func CaminosPorPiso(tiradas []bool) []int {
    pisos := []int{}
    caminos := 1
    for _, cara := range tiradas {
        if cara {
            caminos = caminos + 1
        } else {
            pisos = append(pisos, caminos)
            caminos = 1
        }
    }
    return pisos
}