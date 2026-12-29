package main

type Pedido struct {
    Hora   int
    Nombre string
}

// Ya se sabe que el texto empieza con «anotar».
func LeerPedido(texto string) (Pedido, error) {
    partes := strings.Fields(texto)
    if len(partes) < 3 {
        return Pedido{}, errors.New("no entiendo: " + texto)
    }
    hora, err := strconv.Atoi(partes[1])
    if err != nil {
        return Pedido{}, errors.New("la hora tiene que ser un número")
    }
    return Pedido{Hora: hora, Nombre: strings.Join(partes[2:], " ")}, nil
}