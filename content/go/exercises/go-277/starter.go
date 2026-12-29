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
    c.Pantalla = c.Pantalla + c.Memoria[c.Desde:c.Desde+c.Cuantas] // ¿sin revisar nada?
    c.Ring = 3
}