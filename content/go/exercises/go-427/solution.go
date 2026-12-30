package main

func sumaDeEsperas(llega []int, dura []int, prioridad []int) int {
	falta := append([]int{}, dura...)
	pendientes := &monticulo{prioridad: prioridad}
	ahora, proximo, suma := 0, 0, 0
	for proximo < len(llega) || len(pendientes.timbres) > 0 {
		if len(pendientes.timbres) == 0 {
			ahora = max(ahora, llega[proximo])
		}
		for proximo < len(llega) && llega[proximo] <= ahora {
			pendientes.agregar(proximo)
			proximo++
		}
		timbre := pendientes.timbres[0]
		rato := falta[timbre]
		if proximo < len(llega) {
			rato = min(rato, llega[proximo]-ahora)
		}
		ahora += rato
		falta[timbre] -= rato
		if falta[timbre] == 0 {
			pendientes.sacarPrimero()
			suma += ahora - llega[timbre] - dura[timbre]
		}
	}
	return suma
}

type monticulo struct {
	timbres   []int
	prioridad []int
}

func (m *monticulo) vaAntes(i, j int) bool {
	uno, otro := m.timbres[i], m.timbres[j]
	if m.prioridad[uno] != m.prioridad[otro] {
		return m.prioridad[uno] > m.prioridad[otro]
	}
	return uno < otro
}

func (m *monticulo) agregar(timbre int) {
	m.timbres = append(m.timbres, timbre)
	hijo := len(m.timbres) - 1
	for hijo > 0 {
		padre := (hijo - 1) / 2
		if !m.vaAntes(hijo, padre) {
			return
		}
		m.timbres[hijo], m.timbres[padre] = m.timbres[padre], m.timbres[hijo]
		hijo = padre
	}
}

func (m *monticulo) sacarPrimero() {
	ultimo := len(m.timbres) - 1
	m.timbres[0] = m.timbres[ultimo]
	m.timbres = m.timbres[:ultimo]
	padre := 0
	for {
		mejor := padre
		for hijo := 2*padre + 1; hijo <= 2*padre+2 && hijo < len(m.timbres); hijo++ {
			if m.vaAntes(hijo, mejor) {
				mejor = hijo
			}
		}
		if mejor == padre {
			return
		}
		m.timbres[padre], m.timbres[mejor] = m.timbres[mejor], m.timbres[padre]
		padre = mejor
	}
}
