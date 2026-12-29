package main

func PrimeraLarga(texto string, largo int) string {
    for palabra := range strings.FieldsSeq(texto) {
        return palabra
    }
    return ""
}