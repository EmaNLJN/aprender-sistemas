package main

func Entre(paginas [][]int, siguiente []int, primera int, desde int, hasta int) ([]int, int) {
    encontrados := []int{}
    leidas := 0
    pagina := primera
    hayMas := true
    // Nunca lee más páginas de las que hay.
    for hayMas && leidas < len(paginas) {
        leidas = leidas + 1
        precios := paginas[pagina]
        ultimo := precios[len(precios)-1]
        for _, precio := range precios {
            if precio >= desde && precio <= hasta {
                encontrados = append(encontrados, precio)
            }
        }
        hayMas = ultimo < hasta && siguiente[pagina] != 0
        pagina = siguiente[pagina]
    }
    return encontrados, leidas
}