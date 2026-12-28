package main

func Juntar(a int, b int) int {
    return (a*31 + b) % 1009
}

func RaizDelBloque(huellas []int) int {
    nivel := huellas
    for len(nivel) > 1 {
        arriba := []int{}
        for i := 0; i < len(nivel); i = i + 2 {
            if i+1 < len(nivel) {
                arriba = append(arriba, Juntar(nivel[i], nivel[i+1]))
            } else {
                arriba = append(arriba, Juntar(nivel[i], nivel[i]))
            }
        }
        nivel = arriba
    }
    return nivel[0]
}