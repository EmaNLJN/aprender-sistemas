package main

func LeerFecha(fecha int) (int, int, int) {
    return fecha & 31, fecha >> 5 & 15, fecha>>9 + 1980
}