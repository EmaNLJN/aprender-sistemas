package main

type Agenda struct {
    Paginas []int
    Lugares int
}

func Pedir(a *Agenda, pagina int) bool {
    for _, anotada := range a.Paginas {
        if anotada == pagina {
            return true
        }
    }
    return false // ¿y no la anota?
}