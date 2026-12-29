package main

type Cocina struct {
    Registro []string
}

func (c *Cocina) Anotar(paso string) {
    c.Registro = append(c.Registro, paso)
}

func Cocinar(c *Cocina, receta func() error) error {
    c.Anotar("abrir el gas")
    defer c.Anotar("cerrar el gas")
    c.Anotar("prender el horno")
    defer c.Anotar("apagar el horno")
    return receta()
}