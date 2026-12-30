package main

func paradas(estaciones []int, lineas []int, viajes []int) int {
	cantidad := len(estaciones)
	var proxima [20]int
	for linea := range proxima {
		proxima[linea] = cantidad
	}
	siguiente := make([][20]int, cantidad)
	for estacion := cantidad - 1; estacion >= 0; estacion-- {
		siguiente[estacion] = proxima
		for linea := range lineas[estacion] {
			proxima[linea] = estacion
		}
	}

	total := 0
	for _, destino := range viajes {
		lugar := 0
		for linea := lineas[0] - 1; linea >= 0; linea-- {
			for {
				otra := siguiente[lugar][linea]
				if otra == cantidad || estaciones[otra] > destino {
					break
				}
				lugar = otra
				total++
			}
		}
	}
	return total
}
