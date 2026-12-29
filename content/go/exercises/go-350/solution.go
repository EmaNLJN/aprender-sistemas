package main

func DeMenorAMayor(planilla []int) []int {
    copia := slices.Clone(planilla)
    slices.Sort(copia)
    return copia
}