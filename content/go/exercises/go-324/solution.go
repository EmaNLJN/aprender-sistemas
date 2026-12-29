package main

func Motivo(ocupados []bool, pedido int) string {
    libres := 0
    seguidos := 0
    mayor := 0
    for _, ocupado := range ocupados {
        if ocupado {
            seguidos = 0
        } else {
            libres++
            seguidos++
            if seguidos > mayor {
                mayor = seguidos
            }
        }
    }
    if mayor >= pedido {
        return "entra"
    }
    if libres >= pedido {
        return "está repartido"
    }
    return "no hay"
}