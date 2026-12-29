package main

func Cartel(anterior []int, nuevo []int, boton int) []int {
    cartel := []int{}
    for i := range anterior {
        cartel = append(cartel, Elegir(anterior[i], nuevo[i], boton))
    }
    return cartel
}

// La de las dos cámaras: entrega a si el botón vale 0, y b si vale 1.
func Elegir(a int, b int, boton int) int {
    if boton == 1 {
        return b
    }
    return a
}