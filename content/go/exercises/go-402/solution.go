package main

type Orden struct {
    Accion string
    Hora   int
    Nombre string
}

type Agenda struct {
    Turnos map[int]string
}

func Cumplir(agenda *Agenda, orden Orden, salida io.Writer) error {
    switch orden.Accion {
    case "anotar":
        if err := agenda.Anotar(orden.Hora, orden.Nombre); err != nil {
            return err
        }
        _, err := fmt.Fprintf(salida, "anotado: %d hs, %s\n", orden.Hora, orden.Nombre)
        return err
    case "borrar":
        if err := agenda.Borrar(orden.Hora); err != nil {
            return err
        }
        _, err := fmt.Fprintf(salida, "borrado: %d hs\n", orden.Hora)
        return err
    }
    return agenda.Planilla(salida)
}

func Atender(entrada io.Reader, salida io.Writer) error {
    agenda := Nueva()
    lector := bufio.NewScanner(entrada)
    for lector.Scan() {
        orden, err := Entender(lector.Text())
        if orden.Accion == "chau" {
            fmt.Fprintln(salida, "¡hasta mañana!")
            return nil
        }
        if err == nil {
            err = Cumplir(agenda, orden, salida)
        }
        if err != nil {
            fmt.Fprintln(salida, err)
        }
    }
    return lector.Err()
}

// De acá para abajo está todo lo que ya armaste.

func Entender(texto string) (Orden, error) {
    partes := strings.Fields(texto)
    switch {
    case len(partes) == 0:
        return Orden{}, errors.New("no entiendo: " + texto)
    case partes[0] == "ver" && len(partes) == 1:
        return Orden{Accion: "ver"}, nil
    case partes[0] == "chau" && len(partes) == 1:
        return Orden{Accion: "chau"}, nil
    case partes[0] == "borrar" && len(partes) == 2:
        hora, err := LeerHora(partes[1])
        if err != nil {
            return Orden{}, err
        }
        return Orden{Accion: "borrar", Hora: hora}, nil
    case partes[0] == "anotar" && len(partes) >= 3:
        hora, err := LeerHora(partes[1])
        if err != nil {
            return Orden{}, err
        }
        return Orden{Accion: "anotar", Hora: hora, Nombre: strings.Join(partes[2:], " ")}, nil
    }
    return Orden{}, errors.New("no entiendo: " + texto)
}

func LeerHora(texto string) (int, error) {
    hora, err := strconv.Atoi(texto)
    if err != nil {
        return 0, errors.New("la hora tiene que ser un número")
    }
    return hora, nil
}

var ErrCerrado = errors.New("está cerrado")
var ErrOcupado = errors.New("ya está ocupado")

func Nueva() *Agenda {
    return &Agenda{Turnos: map[int]string{}}
}

func (a *Agenda) Anotar(hora int, nombre string) error {
    if hora < 9 || hora > 17 {
        return fmt.Errorf("a las %d: %w", hora, ErrCerrado)
    }
    if _, ocupado := a.Turnos[hora]; ocupado {
        return fmt.Errorf("a las %d: %w", hora, ErrOcupado)
    }
    a.Turnos[hora] = nombre
    return nil
}

// Ésta es nueva: libera un turno.
func (a *Agenda) Borrar(hora int) error {
    if _, ocupado := a.Turnos[hora]; !ocupado {
        return fmt.Errorf("a las %d: no hay nadie", hora)
    }
    delete(a.Turnos, hora)
    return nil
}

func (a *Agenda) Planilla(salida io.Writer) error {
    for _, hora := range slices.Sorted(maps.Keys(a.Turnos)) {
        if _, err := fmt.Fprintf(salida, "%d hs: %s\n", hora, a.Turnos[hora]); err != nil {
            return err
        }
    }
    _, err := fmt.Fprintf(salida, "quedan %d libres\n", 9-len(a.Turnos))
    return err
}

// Ya está hecha: una charla entera, escrita de antemano. La usan las pruebas.
func Charla(entrada string) string {
    var pantalla strings.Builder
    if err := Atender(strings.NewReader(entrada), &pantalla); err != nil {
        return "falló: " + err.Error()
    }
    return pantalla.String()
}