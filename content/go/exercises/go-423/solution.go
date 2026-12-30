package main

func salida(entradas []bool, compuertas [][2]int) bool {
	cables := append([]bool{}, entradas...)
	for _, compuerta := range compuertas {
		cables = append(cables, !(cables[compuerta[0]] && cables[compuerta[1]]))
	}
	return cables[len(cables)-1]
}
