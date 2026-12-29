package main

type Cocina struct {
    Registro []string
}

func (c *Cocina) Anotar(paso string) {
    c.Registro = append(c.Registro, paso)
}

func Cocinar(c *Cocina, receta func() error) error {
    c.Anotar("abrir el gas")
    c.Anotar("prender el horno")
    err := receta()
    if err != nil {
        return err
    }
    c.Anotar("apagar el horno")
    c.Anotar("cerrar el gas")
    return nil
}