package main

func Paginas(filas int, porPagina int) int {
    if filas%porPagina != 0 {
        return filas/porPagina + 1
    }
    return filas / porPagina
}