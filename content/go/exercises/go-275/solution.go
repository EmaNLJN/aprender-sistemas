package main

type Linea struct {
    Entran  int
    Enviado string
    Pedidos int
}

// Ya está hecha: manda las letras que entran en un pedido, y entrega cuántas mandó.
func Enviar(l *Linea, texto string) int {
    cuantas := len(texto)
    if cuantas > l.Entran {
        cuantas = l.Entran
    }
    l.Enviado = l.Enviado + texto[:cuantas]
    l.Pedidos = l.Pedidos + 1
    return cuantas
}

func EnviarTodo(l *Linea, texto string) {
    for len(texto) > 0 {
        cuantas := Enviar(l, texto)
        texto = texto[cuantas:]
    }
}