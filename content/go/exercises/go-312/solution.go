package main

type Acceso struct {
    Escribe  bool
    Ejecuta  bool
    Programa bool
}

func SePermite(renglon int, a Acceso) bool {
    if renglon&1 == 0 {
        return false
    }
    if a.Escribe && renglon&2 == 0 {
        return false
    }
    if a.Programa && renglon&4 == 0 {
        return false
    }
    if a.Ejecuta && renglon&8 != 0 {
        return false
    }
    return true
}

func Nota(renglon int, a Acceso) int {
    nota := renglon & 1
    if a.Escribe {
        nota = nota | 2
    }
    if a.Programa {
        nota = nota | 4
    }
    if a.Ejecuta {
        nota = nota | 16
    }
    return nota
}