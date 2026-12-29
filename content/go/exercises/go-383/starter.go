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
    return 0
}

func (b Botella) Gramos() int {
    return 0
}

// Ya está hecha: suma cualquier cosa que sepa decir cuánto pesa.
func PesoTotal(cosas []Pesable) int {
    total := 0
    for _, cosa := range cosas {
        total = total + cosa.Gramos()
    }
    return total
}