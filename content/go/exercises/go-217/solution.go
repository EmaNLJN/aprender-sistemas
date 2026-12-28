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
    for lugares > 1 {
        lugares = Repartir(lugares, puertas)
        pisos = pisos + 1
    }
    return pisos * (puertas - 1)
}