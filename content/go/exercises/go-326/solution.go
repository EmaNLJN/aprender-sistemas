package main

func Compactar(marcos []int, mapa []int) int {
    destino := 0
    mudadas := 0
    for marco, pagina := range marcos {
        if pagina != -1 {
            if marco != destino {
                marcos[destino] = pagina
                marcos[marco] = -1
                mapa[pagina] = destino
                mudadas++
            }
            destino++
        }
    }
    return mudadas
}