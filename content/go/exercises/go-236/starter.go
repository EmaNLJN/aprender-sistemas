package main

type Puntaje struct {
    Puntos int
    Menos  *Puntaje
    Mas    *Puntaje
}

func Podio(tabla *Puntaje, lista []int) []int {
    if tabla == nil {
        return lista
    }
    lista = append(lista, tabla.Puntos) // ¿y los de cada lado?
    return lista
}

// Ya están hechas: arman tablas a mano. Las usan las pruebas.
func Nuevo(puntos int, menos *Puntaje, mas *Puntaje) *Puntaje {
    return &Puntaje{Puntos: puntos, Menos: menos, Mas: mas}
}

func Solo(puntos int) *Puntaje {
    return Nuevo(puntos, nil, nil)
}