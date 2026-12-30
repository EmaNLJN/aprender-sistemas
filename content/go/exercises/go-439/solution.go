package main

func pedidosQueEntran(huecos []int, pedidos []int) int {
	arbol := append([]int{}, huecos...)
	for lugar := len(arbol)/2 - 1; lugar >= 0; lugar-- {
		hundir(arbol, lugar)
	}
	entraron := 0
	for _, pedido := range pedidos {
		if len(arbol) > 0 && arbol[0] >= pedido {
			arbol[0] -= pedido
			hundir(arbol, 0)
			entraron++
		}
	}
	return entraron
}

func hundir(arbol []int, lugar int) {
	for {
		mayor := lugar
		for hijo := 2*lugar + 1; hijo <= 2*lugar+2 && hijo < len(arbol); hijo++ {
			if arbol[hijo] > arbol[mayor] {
				mayor = hijo
			}
		}
		if mayor == lugar {
			return
		}
		arbol[lugar], arbol[mayor] = arbol[mayor], arbol[lugar]
		lugar = mayor
	}
}
