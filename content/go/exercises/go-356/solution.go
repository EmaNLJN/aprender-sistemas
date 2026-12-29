package main

func QuedanAdentro(pasadas []string) int {
    adentro := map[string]bool{}
    for _, nombre := range pasadas {
        if adentro[nombre] {
            delete(adentro, nombre)
        } else {
            adentro[nombre] = true
        }
    }
    return len(adentro)
}