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
    for cuantas > 1 {
        cuantas = Paginas(cuantas, porPagina)
        lecturas = lecturas + 1
    }
    return lecturas
}