package main

type Cancion struct {
    Numero    int
    Siguiente *Cancion
}

func PonerUltima(lista *Cancion, numero int) *Cancion {
    nueva := &Cancion{Numero: numero}
    lista.Siguiente = nueva // ¿y las que venían atrás?
    return lista
}

// Ya está hecha: muestra la lista de canciones como números. La usan las pruebas.
func Numeros(lista *Cancion) []int {
    numeros := []int{}
    for c := lista; c != nil; c = c.Siguiente {
        numeros = append(numeros, c.Numero)
    }
    return numeros
}

// Ya está hecha: arma una lista de canciones con esos números. La usan las pruebas.
func Armar(numeros []int) *Cancion {
    var lista *Cancion
    for i := len(numeros) - 1; i >= 0; i-- {
        lista = &Cancion{Numero: numeros[i], Siguiente: lista}
    }
    return lista
}