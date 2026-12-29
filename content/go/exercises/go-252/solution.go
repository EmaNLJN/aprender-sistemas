package main

func Encender(memoria []int) int {
    registro := 0
    lugar := 0
    for memoria[lugar] != 0 {
        accion := memoria[lugar] / 16
        casillero := memoria[lugar] % 16
        lugar = lugar + 1
        if accion == 1 {
            registro = memoria[casillero]
        }
        if accion == 2 {
            registro = registro + memoria[casillero]
        }
        if accion == 3 {
            memoria[casillero] = registro
        }
    }
    return registro
}