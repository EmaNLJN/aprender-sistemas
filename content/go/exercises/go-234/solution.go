package main

type Puntaje struct {
    Puntos int
    Menos  *Puntaje
    Mas    *Puntaje
}

func Buscar(tabla *Puntaje, puntos int) *Puntaje {
    actual := tabla
    for actual != nil {
        if puntos == actual.Puntos {
            return actual
        }
        if puntos < actual.Puntos {
            actual = actual.Menos
        } else {
            actual = actual.Mas
        }
    }
    return nil
}

// Ya están hechas: arman tablas a mano. Las usan las pruebas.
func Nuevo(puntos int, menos *Puntaje, mas *Puntaje) *Puntaje {
    return &Puntaje{Puntos: puntos, Menos: menos, Mas: mas}
}

func Solo(puntos int) *Puntaje {
    return Nuevo(puntos, nil, nil)
}