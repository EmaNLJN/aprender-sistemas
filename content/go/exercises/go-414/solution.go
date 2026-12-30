package main

func juntar(izquierda int, derecha int) int {
	return (izquierda*31 + derecha) % 1009
}

func sumaDeRaices(pedazos []int, cambios [][2]int) int {
	primerPedazo := len(pedazos) - 1
	arbol := make([]int, primerPedazo+len(pedazos))
	copy(arbol[primerPedazo:], pedazos)
	for lugar := primerPedazo - 1; lugar >= 0; lugar-- {
		arbol[lugar] = juntar(arbol[2*lugar+1], arbol[2*lugar+2])
	}

	suma := 0
	for _, cambio := range cambios {
		lugar := primerPedazo + cambio[0]
		arbol[lugar] = cambio[1]
		for lugar > 0 {
			lugar = (lugar - 1) / 2
			arbol[lugar] = juntar(arbol[2*lugar+1], arbol[2*lugar+2])
		}
		suma += arbol[0]
	}
	return suma
}
