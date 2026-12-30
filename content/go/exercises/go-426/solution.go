package main

func cuantasPiezas(anillo []int, puertas [][2]int, permiso []int) int {
	salidas := make([][]int, len(anillo))
	for puerta, par := range puertas {
		desde, hasta := par[0], par[1]
		if anillo[desde] <= permiso[puerta] {
			salidas[desde] = append(salidas[desde], hasta)
		}
	}
	visitada := make([]bool, len(anillo))
	visitada[0] = true
	porRecorrer := []int{0}
	cuantas := 1
	for len(porRecorrer) > 0 {
		pieza := porRecorrer[len(porRecorrer)-1]
		porRecorrer = porRecorrer[:len(porRecorrer)-1]
		for _, vecina := range salidas[pieza] {
			if !visitada[vecina] {
				visitada[vecina] = true
				porRecorrer = append(porRecorrer, vecina)
				cuantas++
			}
		}
	}
	return cuantas
}
