package main

type Carta struct {
    Numero int
    Palo   string
}

func (c Carta) Valor() int {
    if c.Numero >= 10 {
        return 0
    }
    return c.Numero
}

func Envido(mano []Carta) int {
    maximo := 0
    for i := range mano {
        if mano[i].Valor() > maximo {
            maximo = mano[i].Valor()
        }
        for j := i + 1; j < len(mano); j++ {
            if mano[i].Palo == mano[j].Palo {
                par := 20 + mano[i].Valor() + mano[j].Valor()
                if par > maximo {
                    maximo = par
                }
            }
        }
    }
    return maximo
}