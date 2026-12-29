package main

func Pintar(pantalla []int, lugar int, letra string, tinta int, fondo int) {
    pantalla[lugar*2] = int(letra[0])
    pantalla[lugar*2+1] = fondo*16 + tinta
}