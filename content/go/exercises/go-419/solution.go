package main

func correr(fila []int, lugares int) {
	if len(fila) == 0 {
		return
	}
	pasan := lugares % len(fila)
	// Dar vuelta todo pone a los que pasan adelante; después se endereza cada parte.
	slices.Reverse(fila)
	slices.Reverse(fila[:pasan])
	slices.Reverse(fila[pasan:])
}
