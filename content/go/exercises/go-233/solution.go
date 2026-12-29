package main

type Puntaje struct {
    Puntos int
    Menos  *Puntaje
    Mas    *Puntaje
}

func Altura(tabla *Puntaje) int {
    if tabla == nil {
        return 0
    }
    pisosMenos := Altura(tabla.Menos)
    pisosMas := Altura(tabla.Mas)
    if pisosMenos > pisosMas {
        return 1 + pisosMenos
    }
    return 1 + pisosMas
}

// Ya están hechas: arman tablas a mano. Las usan las pruebas.
func Nuevo(puntos int, menos *Puntaje, mas *Puntaje) *Puntaje {
    return &Puntaje{Puntos: puntos, Menos: menos, Mas: mas}
}

func Solo(puntos int) *Puntaje {
    return Nuevo(puntos, nil, nil)
}