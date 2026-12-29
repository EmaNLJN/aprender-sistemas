package main

type Libro struct {
    Titulo  string
    Paginas int
}

func Describir(libro Libro) string {
    return fmt.Sprintf("%s (%d páginas)", libro.Titulo, libro.Paginas)
}