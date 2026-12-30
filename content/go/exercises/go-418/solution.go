package main

func casasEnLaVuelta(papeles []int) int {
	// En qué paso se llegó a cada casa; 0 es que todavía no se llegó.
	llegada := make([]int, len(papeles))
	casa, paso := 0, 1
	for llegada[casa] == 0 {
		llegada[casa] = paso
		casa = papeles[casa]
		paso++
	}
	return paso - llegada[casa]
}
