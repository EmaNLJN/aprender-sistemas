package main

func cuantasSeLiberan(guarda []int, sueltan []int) int {
	usos := make([]int, len(guarda))
	for caja := 1; caja < len(guarda); caja++ {
		usos[caja]++
		usos[guarda[caja]]++
	}
	soltada := make([]bool, len(guarda))
	liberadas := 0
	for _, caja := range sueltan {
		if soltada[caja] {
			continue
		}
		soltada[caja] = true
		pierdeUnUso := caja
		for pierdeUnUso != 0 {
			usos[pierdeUnUso]--
			if usos[pierdeUnUso] > 0 {
				break
			}
			liberadas++
			pierdeUnUso = guarda[pierdeUnUso]
		}
	}
	return liberadas
}
