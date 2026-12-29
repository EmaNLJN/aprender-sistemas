package main

type Terreno struct {
    Desde int
    Largo int
}

func SePisan(a Terreno, b Terreno) bool {
    if a.Desde+a.Largo <= b.Desde || b.Desde+b.Largo <= a.Desde {
        return false
    }
    return true
}