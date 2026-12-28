package main

func Juntar(a int, b int) int {
    return (a*31 + b) % 1009
}

func SubirNivel(huellas []int) []int {
    arriba := []int{}
    for i := 0; i < len(huellas); i = i + 2 {
        pareja := huellas[i]
        if i+1 < len(huellas) {
            pareja = huellas[i+1]
        }
        arriba = append(arriba, Juntar(huellas[i], pareja))
    }
    return arriba
}