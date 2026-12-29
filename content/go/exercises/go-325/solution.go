package main

type Hotel struct {
    Ocupada []bool
    Llaves  []int
}

// Ya está hecha: entrega una habitación libre, o -1 si no queda ninguna.
func Entrar(h *Hotel) int {
    if len(h.Llaves) == 0 {
        return -1
    }
    ultima := len(h.Llaves) - 1
    habitacion := h.Llaves[ultima]
    h.Llaves = h.Llaves[:ultima]
    h.Ocupada[habitacion] = true
    return habitacion
}

func Salir(h *Hotel, habitacion int) {
    if !h.Ocupada[habitacion] {
        return
    }
    h.Ocupada[habitacion] = false
    h.Llaves = append(h.Llaves, habitacion)
}

// Ya está hecho: un hotel con tres habitaciones libres. La primera en darse es la 0.
func Abrir() *Hotel {
    return &Hotel{Ocupada: []bool{false, false, false}, Llaves: []int{2, 1, 0}}
}