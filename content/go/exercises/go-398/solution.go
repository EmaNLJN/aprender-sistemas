package main

type Orden struct {
    Accion string
    Hora   int
    Nombre string
}

func Entender(texto string) (Orden, error) {
    partes := strings.Fields(texto)
    switch {
    case len(partes) == 0:
        return Orden{}, errors.New("no entiendo: " + texto)
    case partes[0] == "ver" && len(partes) == 1:
        return Orden{Accion: "ver"}, nil
    case partes[0] == "borrar" && len(partes) == 2:
        hora, err := LeerHora(partes[1])
        if err != nil {
            return Orden{}, err
        }
        return Orden{Accion: "borrar", Hora: hora}, nil
    case partes[0] == "anotar" && len(partes) == 3:
        hora, err := LeerHora(partes[1])
        if err != nil {
            return Orden{}, err
        }
        return Orden{Accion: "anotar", Hora: hora, Nombre: partes[2]}, nil
    }
    return Orden{}, errors.New("no entiendo: " + texto)
}

// Ya está hecha: convierte la hora, o explica por qué no.
func LeerHora(texto string) (int, error) {
    hora, err := strconv.Atoi(texto)
    if err != nil {
        return 0, errors.New("la hora tiene que ser un número")
    }
    return hora, nil
}