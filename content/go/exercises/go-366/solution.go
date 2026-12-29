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
    switch pago.Forma {
    case Efectivo:
        return pago.Monto - pago.Monto/10
    case Tarjeta:
        if pago.Cuotas < 1 {
            return -1
        }
        return pago.Monto + (pago.Cuotas-1)*100
    }
    return 0
}