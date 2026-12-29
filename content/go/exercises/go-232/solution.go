package main

type Cancion struct {
    Numero    int
    Siguiente *Cancion
}

func SeRepite(lista *Cancion) bool {
    tortuga := lista
    liebre := lista
    for liebre != nil && liebre.Siguiente != nil {
        tortuga = tortuga.Siguiente
        liebre = liebre.Siguiente.Siguiente
        if tortuga == liebre {
            return true
        }
    }
    return false
}

// Ya está hecha: arma una lista de canciones con esos números. La usan las pruebas.
func Armar(numeros []int) *Cancion {
    var lista *Cancion
    for i := len(numeros) - 1; i >= 0; i-- {
        lista = &Cancion{Numero: numeros[i], Siguiente: lista}
    }
    return lista
}

// Ya está hecha: engancha otra después de la última. La usan las pruebas.
func PonerAlFinal(lista *Cancion, otra *Cancion) {
    ultima := lista
    for ultima.Siguiente != nil {
        ultima = ultima.Siguiente
    }
    ultima.Siguiente = otra
}