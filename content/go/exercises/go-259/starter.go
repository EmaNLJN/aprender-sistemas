package main

type Terreno struct {
    Desde int
    Largo int
}

func SePisan(a Terreno, b Terreno) bool {
    return a.Desde == b.Desde // ¿y si uno empieza en el medio del otro?
}