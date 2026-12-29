package main

func Cartel(anterior []int, nuevo []int, boton int) []int {
    return nuevo // cambia solo, sin que nadie apriete
}

// La de las dos cámaras: entrega a si el botón vale 0, y b si vale 1.
func Elegir(a int, b int, boton int) int {
    if boton == 1 {
        return b
    }
    return a
}