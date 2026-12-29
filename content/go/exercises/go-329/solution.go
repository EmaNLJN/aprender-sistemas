package main

func MapaDirecto(invitado []int, anfitrion []int) []int {
    directo := make([]int, len(invitado))
    for pagina, marco := range invitado {
        directo[pagina] = -1
        if marco != -1 {
            directo[pagina] = anfitrion[marco]
        }
    }
    return directo
}