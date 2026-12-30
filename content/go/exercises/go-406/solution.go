package main

func rachaMasLarga(movimientos []int) int {
	primeraVez := map[int]int{0: 0}
	plata, mejor := 0, 0
	for i, movimiento := range movimientos {
		plata += movimiento
		primero, estaba := primeraVez[plata]
		if !estaba {
			primeraVez[plata] = i + 1
			continue
		}
		mejor = max(mejor, i+1-primero)
	}
	return mejor
}
