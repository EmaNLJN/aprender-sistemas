package main

func EnTexto(numero int) string {
    cifras := "0123456789"
    cifra := numero % 10
    return cifras[cifra : cifra+1] // ¿y las demás?
}