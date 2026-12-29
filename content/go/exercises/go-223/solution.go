package main

func Doblar(receta []int) []int {
    nueva := make([]int, len(receta))
    for i := range nueva {
        nueva[i] = receta[i] * 2
    }
    return nueva
}