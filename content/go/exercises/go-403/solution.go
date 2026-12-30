package main

func minutosOcupados(reuniones [][2]int) int {
	enOrden := slices.Clone(reuniones)
	slices.SortFunc(enOrden, func(una, otra [2]int) int { return una[0] - otra[0] })
	ocupados, hasta := 0, 0
	for _, reunion := range enOrden {
		desde := max(reunion[0], hasta)
		if reunion[1] > desde {
			ocupados += reunion[1] - desde
			hasta = reunion[1]
		}
	}
	return ocupados
}
