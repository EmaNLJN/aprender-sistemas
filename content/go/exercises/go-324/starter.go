package main

func Motivo(ocupados []bool, pedido int) string {
    libres := 0
    for _, ocupado := range ocupados {
        if !ocupado {
            libres++
        }
    }
    if libres >= pedido {
        return "entra" // ¿seguro?
    }
    return "no hay"
}