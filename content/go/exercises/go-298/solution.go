package main

func RenglonDe(direccion int, piso int) int {
    return direccion >> (12 + 9*(4-piso)) & 511
}