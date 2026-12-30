package main

func luces(n int) int {
	numeros := n + 1
	total := 0
	for mitad := 1; mitad <= n; mitad *= 2 {
		ciclo := mitad * 2
		total += numeros / ciclo * mitad
		total += max(0, numeros%ciclo-mitad)
	}
	return total
}
