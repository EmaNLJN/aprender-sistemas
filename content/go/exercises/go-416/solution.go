package main

type persona struct {
	urgencia, llegada int
}

func pasaAntes(una, otra persona) bool {
	if una.urgencia != otra.urgencia {
		return una.urgencia > otra.urgencia
	}
	return una.llegada < otra.llegada
}

func anotar(sala []persona, nueva persona) []persona {
	sala = append(sala, nueva)
	lugar := len(sala) - 1
	for lugar > 0 && pasaAntes(sala[lugar], sala[(lugar-1)/2]) {
		arriba := (lugar - 1) / 2
		sala[lugar], sala[arriba] = sala[arriba], sala[lugar]
		lugar = arriba
	}
	return sala
}

func sacarPrimera(sala []persona) []persona {
	ultima := len(sala) - 1
	sala[0] = sala[ultima]
	sala = sala[:ultima]
	lugar := 0
	for {
		mejor := lugar
		for _, abajo := range []int{2*lugar + 1, 2*lugar + 2} {
			if abajo < len(sala) && pasaAntes(sala[abajo], sala[mejor]) {
				mejor = abajo
			}
		}
		if mejor == lugar {
			return sala
		}
		sala[lugar], sala[mejor] = sala[mejor], sala[lugar]
		lugar = mejor
	}
}

func laEsperaMasLarga(minutos []int) int {
	sala := []persona{}
	masLarga := 0
	for ahora, urgencia := range minutos {
		if urgencia > 0 {
			sala = anotar(sala, persona{urgencia, ahora})
		} else if len(sala) > 0 {
			masLarga = max(masLarga, ahora-sala[0].llegada)
			sala = sacarPrimera(sala)
		}
	}
	return masLarga
}
