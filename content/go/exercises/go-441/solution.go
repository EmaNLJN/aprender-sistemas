package main

type anotada struct {
	pagina, cuando int
}

func cuantoTarda(paginas []int, atajos int, marcos int) int {
	enMemoria := map[int]bool{}
	entradas := []int{}
	cuaderno := map[int]int{}
	anotadas := []anotada{}
	tiempo := 0
	for pedido, pagina := range paginas {
		if _, esta := cuaderno[pagina]; esta {
			tiempo++
			continue
		}
		if enMemoria[pagina] {
			tiempo += 5
		} else {
			tiempo += 1005
			if len(enMemoria) == marcos {
				vieja := entradas[0]
				entradas = entradas[1:]
				delete(enMemoria, vieja)
				delete(cuaderno, vieja)
			}
			enMemoria[pagina] = true
			entradas = append(entradas, pagina)
		}
		if atajos == 0 {
			continue
		}
		if len(cuaderno) == atajos {
			for {
				vieja := anotadas[0]
				anotadas = anotadas[1:]
				if cuando, esta := cuaderno[vieja.pagina]; esta && cuando == vieja.cuando {
					delete(cuaderno, vieja.pagina)
					break
				}
			}
		}
		cuaderno[pagina] = pedido
		anotadas = append(anotadas, anotada{pagina, pedido})
	}
	return tiempo
}
