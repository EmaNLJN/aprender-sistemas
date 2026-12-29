package main

type Fila struct {
    Paginas []int
    Lugares int
}

func Usar(f *Fila, pagina int) bool {
    for i, anotada := range f.Paginas {
        if anotada == pagina {
            f.Paginas = append(f.Paginas[:i], f.Paginas[i+1:]...)
            f.Paginas = append(f.Paginas, pagina)
            return true
        }
    }
    f.Paginas = append(f.Paginas, pagina)
    if len(f.Paginas) > f.Lugares {
        f.Paginas = f.Paginas[1:]
    }
    return false
}