package main

func cuantasCopias(programas int, escrituras [][2]int) int {
	yaEscribieron := map[[2]int]bool{}
	copiasDePagina := map[int]int{}
	copias := 0
	for _, escritura := range escrituras {
		if yaEscribieron[escritura] {
			continue
		}
		yaEscribieron[escritura] = true
		pagina := escritura[1]
		if copiasDePagina[pagina] < programas-1 {
			copiasDePagina[pagina]++
			copias++
		}
	}
	return copias
}
