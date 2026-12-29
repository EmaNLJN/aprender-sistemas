package main

func Rifa(texto string) int {
    numero, err := strconv.Atoi(texto)
    if err != nil {
        return -1
    }
    return numero
}