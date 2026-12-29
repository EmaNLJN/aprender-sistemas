package main

func Doblar(receta []int) []int {
    nueva := receta // ¿una receta nueva?
    for i := range nueva {
        nueva[i] = nueva[i] * 2
    }
    return nueva
}