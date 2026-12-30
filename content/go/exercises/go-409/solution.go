package main

func estaOrdenado(numero []int, izquierda []int, derecha []int) bool {
	menorDeAbajo := slices.Clone(numero)
	mayorDeAbajo := slices.Clone(numero)
	for cartel := len(numero) - 1; cartel >= 1; cartel-- {
		if aLaIzquierda := izquierda[cartel]; aLaIzquierda != 0 {
			if mayorDeAbajo[aLaIzquierda] >= numero[cartel] {
				return false
			}
			menorDeAbajo[cartel] = menorDeAbajo[aLaIzquierda]
		}
		if aLaDerecha := derecha[cartel]; aLaDerecha != 0 {
			if menorDeAbajo[aLaDerecha] <= numero[cartel] {
				return false
			}
			mayorDeAbajo[cartel] = mayorDeAbajo[aLaDerecha]
		}
	}
	return true
}
