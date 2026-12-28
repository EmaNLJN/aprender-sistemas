package main

func Repartir(lugares int, puertas int) int {
    if lugares%puertas == 0 {
        return lugares / puertas
    }
    return lugares/puertas + 1
}

func HuellasDeLaPrueba(cuentas int, puertas int) int {
    lugares := cuentas
    pisos := 0
    if lugares > 1 { // ¿una sola vez?
        lugares = Repartir(lugares, puertas)
        pisos = pisos + 1
    }
    return pisos * (puertas - 1)
}