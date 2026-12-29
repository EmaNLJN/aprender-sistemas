package main

func Anotar(salida io.Writer, plato string, precio int) error {
    fmt.Fprintf(salida, "%s\n", plato)
    return nil
}