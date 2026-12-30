package main

func dondeTermina(mapa []int, pagina int, maquinas int) int {
	visitadaEn := map[int]int{}
	camino := []int{}
	actual := pagina
	for len(camino) < maquinas {
		if entrada, visitada := visitadaEn[actual]; visitada {
			vuelta := len(camino) - entrada
			return camino[entrada+(maquinas-entrada)%vuelta]
		}
		visitadaEn[actual] = len(camino)
		camino = append(camino, actual)
		actual = mapa[actual]
	}
	return actual
}
