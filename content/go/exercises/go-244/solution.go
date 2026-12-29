package main

func Pantalla(vereda int, patio int, boton int) int {
    return Alguno(LosDos(vereda, Negar(boton)), LosDos(patio, boton))
}

// Ya están hechas, todas con Nand por dentro.
func Negar(a int) int {
    return Nand(a, a)
}

func LosDos(a int, b int) int {
    return Negar(Nand(a, b))
}

func Alguno(a int, b int) int {
    return Nand(Negar(a), Negar(b))
}

func Nand(a int, b int) int {
    if a == 1 && b == 1 {
        return 0
    }
    return 1
}