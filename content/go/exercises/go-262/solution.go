package main

type Procesador struct {
    Ring int
    Paso int
}

type Puerta struct {
    Destino int
    Nivel   int
}

func Cruzar(p *Procesador, puertas []Puerta, cual int) bool {
    if cual >= len(puertas) || p.Ring > puertas[cual].Nivel {
        return false
    }
    p.Ring = 0
    p.Paso = puertas[cual].Destino
    return true
}