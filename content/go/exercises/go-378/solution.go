package main

func PrimeraLarga(texto string, largo int) string {
    for palabra := range strings.FieldsSeq(texto) {
        if len([]rune(palabra)) > largo {
            return palabra
        }
    }
    return ""
}