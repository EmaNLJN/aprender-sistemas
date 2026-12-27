package main

func Abdominales(dias int) int {
    total := 0
    for dia := range dias {
        total = total + 20 + dia
    }
    return total
}