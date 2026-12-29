package main

type Salida struct {
    Pendiente string
    Pantalla  string
    Viajes    int
}

func Poner(s *Salida, letra string) {
    s.Pantalla = s.Pantalla + letra
    s.Viajes = s.Viajes + 1 // un viaje por letra
}

// Ya está hecha: pone un texto entero, letra por letra. La usan las pruebas.
func PonerTexto(texto string) *Salida {
    s := &Salida{}
    for i := 0; i < len(texto); i++ {
        Poner(s, texto[i:i+1])
    }
    return s
}