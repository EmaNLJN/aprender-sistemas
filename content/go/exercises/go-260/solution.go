package main

type Terreno struct {
    Desde int
    Largo int
}

func EntraTodo(t Terreno, lugar int, cuantos int) bool {
    return lugar+cuantos <= t.Largo
}