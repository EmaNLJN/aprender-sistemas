package main

func TablasNecesarias(paginas []int) int {
    return 1 // la de arriba, ¿y las demás?
}

// Ya está hecha: en cuántos grupos distintos caen las páginas, corriendo esos cables.
func Grupos(paginas []int, cables int) int {
    cuantos := 0
    for i, pagina := range paginas {
        if i == 0 || pagina>>cables != paginas[i-1]>>cables {
            cuantos++
        }
    }
    return cuantos
}