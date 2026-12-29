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
    a.Paginas = append(a.Paginas, pagina)
    if len(a.Paginas) > a.Lugares {
        a.Paginas = a.Paginas[1:]
    }
    return false
}