package main

type Maquina struct {
    Paso     int
    Regresos []int
}

func Desviar(m *Maquina, destino int) {
    m.Regresos = append(m.Regresos, m.Paso+1)
    m.Paso = destino
}

func Regresar(m *Maquina) {
    ultimo := len(m.Regresos) - 1
    m.Paso = m.Regresos[ultimo]
    m.Regresos = m.Regresos[:ultimo]
}