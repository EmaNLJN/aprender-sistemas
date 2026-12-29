package main

func Juntar(primera []string, segunda []string) []string {
    todas := slices.Concat(primera, segunda)
    slices.Sort(todas)
    return slices.Compact(todas)
}