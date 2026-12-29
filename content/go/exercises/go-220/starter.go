package main

func Cargar(bateria *int, puntos int) {
    total := *bateria + puntos
    if total > 100 {
        total = 100
    }
    // ¿quién se entera de total?
}