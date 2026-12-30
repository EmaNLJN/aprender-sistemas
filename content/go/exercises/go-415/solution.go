package main

func punta(sigueA []int, valido []bool) int {
	largos := make([]int, len(sigueA))
	largos[0] = 1
	ganador := 0
	for bloque := 1; bloque < len(sigueA); bloque++ {
		largoAnterior := largos[sigueA[bloque]]
		if valido[bloque] && largoAnterior > 0 {
			largos[bloque] = largoAnterior + 1
		}
		if largos[bloque] > largos[ganador] {
			ganador = bloque
		}
	}
	return ganador
}
