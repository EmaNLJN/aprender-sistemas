package main

func QuedanAdentro(pasadas []string) int {
    adentro := map[string]bool{}
    for _, nombre := range pasadas {
        adentro[nombre] = true // ¿y si ya estaba?
    }
    return len(adentro)
}