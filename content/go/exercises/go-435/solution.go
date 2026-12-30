package main

func fallos(paginas []int, lugares int) int {
	anotadas := map[int]bool{}
	enOrden := []int{}
	total := 0
	for _, pagina := range paginas {
		if pagina == 0 {
			anotadas = map[int]bool{}
			enOrden = []int{}
		} else if !anotadas[pagina] {
			total++
			anotadas[pagina] = true
			enOrden = append(enOrden, pagina)
			if len(enOrden) > lugares {
				delete(anotadas, enOrden[0])
				enOrden = enOrden[1:]
			}
		}
	}
	return total
}
