package main

func Entrada(edad int) int {
    if edad < 12 {
        return 500
    } else if edad >= 65 {
        return 400
    } else {
        return 800
    }
}