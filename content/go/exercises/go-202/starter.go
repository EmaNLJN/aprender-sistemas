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
        // ¿qué precios de esta página sirven?
        hayMas = ultimo < 0 // ¿cuándo hay que seguir?
        pagina = siguiente[pagina]
    }
    return encontrados, leidas
}