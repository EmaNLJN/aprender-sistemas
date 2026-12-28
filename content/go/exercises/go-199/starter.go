package main

func Paginas(filas int, porPagina int) int {
    if filas%porPagina != 0 {
        return filas/porPagina + 1
    }
    return filas / porPagina
}

func Lecturas(filas int, porPagina int) int {
    cuantas := Paginas(filas, porPagina)
    lecturas := 1
    if cuantas > 1 {
        // ¿cuántos niveles hacen falta?
    }
    return lecturas
}