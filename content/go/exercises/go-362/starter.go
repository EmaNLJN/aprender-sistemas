package main

type Carta struct {
    Numero int
    Palo   string
}

func (c Carta) Valor() int {
    return c.Numero
}

func Envido(mano []Carta) int {
    maximo := 0
    for i := range mano {
        if mano[i].Valor() > maximo {
            maximo = mano[i].Valor()
        }
        for j := i + 1; j < len(mano); j++ {
        }
    }
    return maximo
}