package main

func pedidosBuenos(zonas [][2]int, pedidos [][2]int) int {
	tramos := [][2]int{}
	for _, zona := range zonas {
		ultimo := len(tramos) - 1
		if ultimo >= 0 && tramos[ultimo][1] == zona[0] {
			tramos[ultimo][1] = zona[1]
		} else {
			tramos = append(tramos, zona)
		}
	}
	aceptados := 0
	for _, pedido := range pedidos {
		desde, cuantos := pedido[0], pedido[1]
		anteriores, _ := slices.BinarySearchFunc(tramos, desde+1, func(tramo [2]int, lugar int) int {
			return tramo[0] - lugar
		})
		if cuantos == 0 || (anteriores > 0 && desde+cuantos <= tramos[anteriores-1][1]) {
			aceptados++
		}
	}
	return aceptados
}
