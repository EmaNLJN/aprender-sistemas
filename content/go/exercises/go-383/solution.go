package main

type Pesable interface {
    Gramos() int
}

type Cuaderno struct {
    Hojas int
}

type Botella struct {
    Mililitros int
    Llena      bool
}

func (c Cuaderno) Gramos() int {
    return c.Hojas * 4
}

func (b Botella) Gramos() int {
    gramos := 50
    if b.Llena {
        gramos = gramos + b.Mililitros
    }
    return gramos
}

// Ya está hecha: suma cualquier cosa que sepa decir cuánto pesa.
func PesoTotal(cosas []Pesable) int {
    total := 0
    for _, cosa := range cosas {
        total = total + cosa.Gramos()
    }
    return total
}