package main

func cuandoTermina(faltan []int, turno int, cual int) int {
	vueltas := (faltan[cual] + turno - 1) / turno
	pasos := 0
	for lugar, falta := range faltan {
		turnos := vueltas
		if lugar > cual {
			turnos--
		}
		pasos += min(falta, turnos*turno)
	}
	return pasos
}
