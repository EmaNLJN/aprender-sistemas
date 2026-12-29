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
    p.Ring = 0 // ¿cualquiera? ¿y a dónde va?
    return true
}