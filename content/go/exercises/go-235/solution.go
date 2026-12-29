package main

type Puntaje struct {
    Puntos int
    Menos  *Puntaje
    Mas    *Puntaje
}

func BienArmada(tabla *Puntaje) bool {
    return revisar(tabla, nil, nil)
}

func revisar(tabla *Puntaje, minimo *Puntaje, maximo *Puntaje) bool {
    if tabla == nil {
        return true
    }
    if minimo != nil && tabla.Puntos <= minimo.Puntos {
        return false
    }
    if maximo != nil && tabla.Puntos >= maximo.Puntos {
        return false
    }
    return revisar(tabla.Menos, minimo, tabla) && revisar(tabla.Mas, tabla, maximo)
}

// Ya están hechas: arman tablas a mano. Las usan las pruebas.
func Nuevo(puntos int, menos *Puntaje, mas *Puntaje) *Puntaje {
    return &Puntaje{Puntos: puntos, Menos: menos, Mas: mas}
}

func Solo(puntos int) *Puntaje {
    return Nuevo(puntos, nil, nil)
}