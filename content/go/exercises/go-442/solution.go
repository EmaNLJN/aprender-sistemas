package main

func pico(pide []int, suelta []int, cuanto []int) int {
	cambios := [][2]int{}
	for pedazo := range pide {
		cambios = append(cambios, [2]int{pide[pedazo], cuanto[pedazo]})
		cambios = append(cambios, [2]int{suelta[pedazo], -cuanto[pedazo]})
	}
	slices.SortFunc(cambios, func(uno, otro [2]int) int {
		if uno[0] != otro[0] {
			return uno[0] - otro[0]
		}
		return uno[1] - otro[1]
	})
	ocupada, mayor := 0, 0
	for _, cambio := range cambios {
		ocupada += cambio[1]
		mayor = max(mayor, ocupada)
	}
	return mayor
}
