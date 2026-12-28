package main

func Juntar(a int, b int) int {
    return (a*31 + b) % 1009
}

func Raiz(huellas []int) int {
    nivel := huellas
    for len(nivel) > 1 {
        arriba := []int{}
        for i := 0; i < len(nivel); i = i + 2 {
            pareja := nivel[i]
            if i+1 < len(nivel) {
                pareja = nivel[i+1]
            }
            arriba = append(arriba, Juntar(nivel[i], pareja))
        }
        nivel = arriba
    }
    return nivel[0]
}