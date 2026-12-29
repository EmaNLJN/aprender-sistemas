package main

type Equipo struct {
    Nombre string
    Puntos int
    Goles  int
}

func Tabla(equipos []Equipo) []Equipo {
    copia := slices.Clone(equipos)
    slices.SortFunc(copia, func(a, b Equipo) int {
        return cmp.Or(
            cmp.Compare(b.Puntos, a.Puntos),
            cmp.Compare(b.Goles, a.Goles),
            cmp.Compare(a.Nombre, b.Nombre),
        )
    })
    return copia
}