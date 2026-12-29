package main

func CajaAbierta(gerente int, cajera int) int {
    return Nand(gerente, cajera) // sale al revés
}

// La única pieza. Entrega 0 sólo si las dos entradas valen 1.
func Nand(a int, b int) int {
    if a == 1 && b == 1 {
        return 0
    }
    return 1
}