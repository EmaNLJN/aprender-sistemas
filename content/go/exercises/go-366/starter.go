package main

type Forma int

const (
    Efectivo Forma = iota
    Tarjeta
    Fiado
)

type Pago struct {
    Forma  Forma
    Monto  int
    Cuotas int
}

func Cobrar(pago Pago) int {
    return pago.Monto
}