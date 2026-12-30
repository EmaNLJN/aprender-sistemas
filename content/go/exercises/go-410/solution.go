package main

func varillasTorcidas(izquierda []int, derecha []int) int {
	altura := make([]int, len(izquierda))
	torcidas := 0
	for varilla := len(izquierda) - 1; varilla >= 1; varilla-- {
		deIzquierda := altura[izquierda[varilla]]
		deDerecha := altura[derecha[varilla]]
		if deIzquierda-deDerecha > 1 || deDerecha-deIzquierda > 1 {
			torcidas++
		}
		altura[varilla] = 1 + max(deIzquierda, deDerecha)
	}
	return torcidas
}
