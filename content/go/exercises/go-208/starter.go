package main

func Huella(datos []int) int {
    huella := 7
    for _, dato := range datos {
        huella = huella + dato // ¿y el orden?
    }
    return huella
}