package main

func esperaMasLarga(temperaturas []int) int {
	esperan := []int{}
	masLarga := 0
	for hoy, temperatura := range temperaturas {
		for len(esperan) > 0 && temperaturas[esperan[len(esperan)-1]] < temperatura {
			dia := esperan[len(esperan)-1]
			esperan = esperan[:len(esperan)-1]
			masLarga = max(masLarga, hoy-dia)
		}
		esperan = append(esperan, hoy)
	}
	return masLarga
}
