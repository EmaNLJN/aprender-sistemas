package main

type Persona struct {
    Numero    int
    Siguiente *Persona
}

type Fila struct {
    Primera *Persona
    Ultima  *Persona
}

func Llegar(fila *Fila, numero int) {
    nueva := &Persona{Numero: numero}
    if fila.Ultima == nil {
        fila.Primera = nueva
    } else {
        fila.Ultima.Siguiente = nueva
    }
    fila.Ultima = nueva
}

func Atender(fila *Fila) int {
    if fila.Primera == nil {
        return 0
    }
    numero := fila.Primera.Numero
    fila.Primera = fila.Primera.Siguiente
    if fila.Primera == nil {
        fila.Ultima = nil
    }
    return numero
}