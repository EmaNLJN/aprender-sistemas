package main

type Puntaje struct {
    Puntos int
    Menos  *Puntaje
    Mas    *Puntaje
}

func Borrar(tabla *Puntaje, puntos int) *Puntaje {
    if tabla == nil {
        return nil
    }
    if puntos < tabla.Puntos {
        tabla.Menos = Borrar(tabla.Menos, puntos)
        return tabla
    }
    if puntos > tabla.Puntos {
        tabla.Mas = Borrar(tabla.Mas, puntos)
        return tabla
    }
    if tabla.Menos == nil {
        return tabla.Mas
    }
    if tabla.Mas == nil {
        return tabla.Menos
    }
    reemplazo := tabla.Mas
    for reemplazo.Menos != nil {
        reemplazo = reemplazo.Menos
    }
    tabla.Puntos = reemplazo.Puntos
    tabla.Mas = Borrar(tabla.Mas, reemplazo.Puntos)
    return tabla
}

// Ya están hechas: arman tablas a mano. Las usan las pruebas.
func Nuevo(puntos int, menos *Puntaje, mas *Puntaje) *Puntaje {
    return &Puntaje{Puntos: puntos, Menos: menos, Mas: mas}
}

func Solo(puntos int) *Puntaje {
    return Nuevo(puntos, nil, nil)
}

// Ya está hecha: entrega los puntajes de menor a mayor. La usan las pruebas.
func EnLista(tabla *Puntaje) []int {
    if tabla == nil {
        return []int{}
    }
    lista := append(EnLista(tabla.Menos), tabla.Puntos)
    for _, puntos := range EnLista(tabla.Mas) {
        lista = append(lista, puntos)
    }
    return lista
}