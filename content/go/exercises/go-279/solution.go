package main

func LibretaFinal(turnos string) int {
    libreta := 0
    cabeza := []int{0, 0}
    paso := []int{0, 0}
    suma := []int{1, 10}
    for i := 0; i < len(turnos); i++ {
        persona := 0
        if turnos[i:i+1] == "B" {
            persona = 1
        }
        if paso[persona] == 0 {
            cabeza[persona] = libreta
        }
        if paso[persona] == 1 {
            cabeza[persona] = cabeza[persona] + suma[persona]
        }
        if paso[persona] == 2 {
            libreta = cabeza[persona]
        }
        paso[persona] = paso[persona] + 1
    }
    return libreta
}