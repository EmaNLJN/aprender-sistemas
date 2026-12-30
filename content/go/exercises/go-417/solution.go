package main

func sumaDePunteros(puntos []int, cambios [][2]int) int {
	jugadores := len(puntos)
	// torneo[jugadores+j] es el puntaje de j, y torneo[i] es el mayor de torneo[2*i] y torneo[2*i+1].
	torneo := make([]int, 2*jugadores)
	copy(torneo[jugadores:], puntos)
	for i := jugadores - 1; i > 0; i-- {
		torneo[i] = max(torneo[2*i], torneo[2*i+1])
	}
	suma := 0
	for _, cambio := range cambios {
		lugar := jugadores + cambio[0]
		torneo[lugar] = cambio[1]
		for lugar > 1 {
			lugar /= 2
			torneo[lugar] = max(torneo[2*lugar], torneo[2*lugar+1])
		}
		suma += torneo[1]
	}
	return suma
}
