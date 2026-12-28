package main

func CaminosPorPiso(tiradas []bool) []int {
    pisos := []int{}
    caminos := 1
    for _, cara := range tiradas {
        if cara {
            // ¿qué cambia si salió cara?
        }
        pisos = append(pisos, caminos) // ¿siempre?
    }
    return pisos
}