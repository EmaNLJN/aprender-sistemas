package main

func PasosEnTotal(dias []int) int {
    total := 0
    for _, pasos := range dias {
        total = total + pasos
    }
    return total
}