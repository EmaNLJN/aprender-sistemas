package main

type Sala struct {
    llave    sync.Mutex
    asientos [10]string
}

// Ya está hecha: el banco tarda un poquito en contestar.
func Pagar() {
    time.Sleep(5 * time.Millisecond)
}

// Ya está hecha: todas esas personas quieren el mismo asiento, a la vez.
// Entrega cuántas creen que lo consiguieron.
func Estreno(sala *Sala, asiento int, personas int) int {
    var grupo sync.WaitGroup
    respuestas := make([]bool, personas)
    for i := range personas {
        grupo.Go(func() {
            respuestas[i] = sala.Reservar(asiento, fmt.Sprint("persona ", i))
        })
    }
    grupo.Wait()
    contentas := 0
    for _, consiguio := range respuestas {
        if consiguio {
            contentas++
        }
    }
    return contentas
}

func (s *Sala) Reservar(asiento int, nombre string) bool {
    s.llave.Lock()
    defer s.llave.Unlock()
    if s.asientos[asiento] != "" {
        return false
    }
    Pagar()
    s.asientos[asiento] = nombre
    return true
}

func (s *Sala) Libres() int {
    s.llave.Lock()
    defer s.llave.Unlock()
    libres := 0
    for _, nombre := range s.asientos {
        if nombre == "" {
            libres++
        }
    }
    return libres
}