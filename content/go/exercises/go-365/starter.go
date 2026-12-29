package main

type Estado int

const (
    Aprobada Estado = iota
    Rechazada
    Pendiente
)

type Solicitud struct {
    Nombre string
    Estado Estado
}

func Mostrar(s Solicitud) string {
    switch s.Estado {
    case Aprobada:
        return s.Nombre + ": aprobada"
    case Rechazada:
        return s.Nombre + ": rechazada"
    default:
        return s.Nombre + ": pendiente"
    }
}