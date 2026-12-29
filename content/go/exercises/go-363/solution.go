package main

type Palo int

const (
    Oro Palo = iota
    Copa
    Espada
    Basto
)

func Nombre(palo Palo) string {
    switch palo {
    case Oro:
        return "oro"
    case Copa:
        return "copa"
    case Espada:
        return "espada"
    case Basto:
        return "basto"
    default:
        return "?"
    }
}