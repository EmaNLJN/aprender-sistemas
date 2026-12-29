package main

func LeerFecha(fecha int) (int, int, int) {
    return fecha & 31, 1, 1980 // ¿y el mes, y el año?
}