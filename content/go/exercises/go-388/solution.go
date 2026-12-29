package main

func Anotar(salida io.Writer, plato string, precio int) error {
    _, err := fmt.Fprintf(salida, "%s: $%d\n", plato, precio)
    return err
}