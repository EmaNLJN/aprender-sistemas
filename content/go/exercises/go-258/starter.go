package main

func HastaDonde(ordenes []string, ring int) int {
    return len(ordenes) // ¿y las reservadas?
}

// Ya está hecha: las órdenes que sólo puede dar el ring 0.
func EsReservada(orden string) bool {
    for _, reservada := range []string{"parar", "cambiar los permisos"} {
        if orden == reservada {
            return true
        }
    }
    return false
}