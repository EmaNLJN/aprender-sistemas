package main

func tramoMasLargo(paginas []int, marcos int) int {
	veces := map[int]int{}
	desde, masLargo := 0, 0
	for hasta, pagina := range paginas {
		veces[pagina]++
		for len(veces) > marcos {
			sale := paginas[desde]
			desde++
			veces[sale]--
			if veces[sale] == 0 {
				delete(veces, sale)
			}
		}
		masLargo = max(masLargo, hasta+1-desde)
	}
	return masLargo
}
