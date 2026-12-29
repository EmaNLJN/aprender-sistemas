package main

func Agendar(agenda []string, nombre string) []string {
    lugar, esta := slices.BinarySearch(agenda, nombre)
    if esta {
        return agenda
    }
    return slices.Insert(slices.Clone(agenda), lugar, nombre)
}