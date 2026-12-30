package main

func faltas(paginas []int, marcos int) int {
	ultimoUso := map[int]int{}
	masVieja, cuantas := 0, 0
	for ahora, pagina := range paginas {
		_, estaba := ultimoUso[pagina]
		ultimoUso[pagina] = ahora
		if estaba {
			continue
		}
		cuantas++
		if len(ultimoUso) > marcos {
			for {
				uso, esta := ultimoUso[paginas[masVieja]]
				if esta && uso == masVieja {
					break
				}
				masVieja++
			}
			delete(ultimoUso, paginas[masVieja])
		}
	}
	return cuantas
}
