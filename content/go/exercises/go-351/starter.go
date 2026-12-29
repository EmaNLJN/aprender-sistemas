package main

func Agendar(agenda []string, nombre string) []string {
    _, esta := slices.BinarySearch(agenda, nombre)
    if esta {
        return agenda
    }
    return append(slices.Clone(agenda), nombre) // ¿va siempre al final?
}