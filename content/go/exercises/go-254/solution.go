package main

func EnTexto(numero int) string {
    cifras := "0123456789"
    if numero == 0 {
        return "0"
    }
    texto := ""
    for numero > 0 {
        cifra := numero % 10
        texto = cifras[cifra:cifra+1] + texto
        numero = numero / 10
    }
    return texto
}