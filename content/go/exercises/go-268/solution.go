package main

func EsElMismo(mapaA []int, mapaB []int, direccion int) bool {
    pagina := direccion / 4096
    return mapaA[pagina] == mapaB[pagina]
}