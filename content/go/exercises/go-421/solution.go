package main

// Entrega las alturas ordenadas de menor a mayor, y cuántas veces una más alta estaba delante.
func ordenarYContar(alturas []int) ([]int, int) {
	if len(alturas) < 2 {
		return alturas, 0
	}
	mitad := len(alturas) / 2
	adelante, tapanAdelante := ordenarYContar(alturas[:mitad])
	atras, tapanAtras := ordenarYContar(alturas[mitad:])
	tapan := tapanAdelante + tapanAtras
	juntas := make([]int, 0, len(alturas))
	i := 0
	for _, altura := range atras {
		for i < len(adelante) && adelante[i] <= altura {
			juntas = append(juntas, adelante[i])
			i++
		}
		// Las que quedan de la mitad de adelante son todas más altas.
		tapan += len(adelante) - i
		juntas = append(juntas, altura)
	}
	return append(juntas, adelante[i:]...), tapan
}

func cuantosTapan(alturas []int) int {
	_, tapan := ordenarYContar(alturas)
	return tapan
}
