package main

func cuantosEntran(llegadas []int, cupo int, turno int) int {
	adentro := []int{}
	entraron := 0
	for _, llegada := range llegadas {
		for len(adentro) > 0 && llegada-adentro[0] >= turno {
			adentro = adentro[1:]
		}
		if len(adentro) < cupo {
			adentro = append(adentro, llegada)
			entraron++
		}
	}
	return entraron
}
