package main

func TraducirCon(mapa []int, direccion int) int {
    pagina := direccion >> 12
    lugar := direccion & 4095
    return mapa[pagina]<<12 | lugar
}