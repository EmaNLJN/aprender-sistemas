package main

type Cancion struct {
    Numero    int
    Siguiente *Cancion
}

func PonerPrimera(lista *Cancion, numero int) *Cancion {
    return &Cancion{Numero: numero, Siguiente: lista}
}

// Ya está hecha: muestra la lista de canciones como números. La usan las pruebas.
func Numeros(lista *Cancion) []int {
    numeros := []int{}
    for c := lista; c != nil; c = c.Siguiente {
        numeros = append(numeros, c.Numero)
    }
    return numeros
}