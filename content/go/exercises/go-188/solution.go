package main

func Sube(abuelo string, padre string, nieto string) string {
    if abuelo < padre && padre < nieto {
        return padre
    }
    if abuelo > padre && padre > nieto {
        return padre
    }
    return nieto
}