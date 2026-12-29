package main

type Fila struct {
    Paginas []int
    Lugares int
}

func Usar(f *Fila, pagina int) bool {
    for _, anotada := range f.Paginas {
        if anotada == pagina {
            return true // ¿y sigue en el mismo lugar?
        }
    }
    f.Paginas = append(f.Paginas, pagina)
    if len(f.Paginas) > f.Lugares {
        f.Paginas = f.Paginas[1:]
    }
    return false
}