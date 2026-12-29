package main

type Libro struct {
    Titulo  string
    Paginas int
}

func Describir(libro Libro) string {
    return libro.Titulo
}