package main

type Compu struct {
    Ring      int
    Numero    int
    Desde     int
    Cuantas   int
    Respuesta int
    Memoria   string
    Pantalla  string
}

func Llamada(c *Compu) {
    c.Ring = 0
    if c.Numero != 1 {
        c.Respuesta = -38
    } else if c.Desde < 0 || c.Cuantas < 0 || c.Desde+c.Cuantas > len(c.Memoria) {
        c.Respuesta = -14
    } else {
        c.Pantalla = c.Pantalla + c.Memoria[c.Desde:c.Desde+c.Cuantas]
        c.Respuesta = c.Cuantas
    }
    c.Ring = 3
}