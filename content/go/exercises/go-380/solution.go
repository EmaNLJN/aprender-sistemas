package main

// Va sacando los platos de la cocina, de a uno.
func Cocina(platos []string) iter.Seq[string] {
    return func(yield func(string) bool) {
        for _, plato := range platos {
            if !yield(plato) {
                return
            }
        }
    }
}

// Come hasta que no tiene más hambre, y dice qué comió.
func Cenar(platos []string, hambre int) []string {
    comidos := []string{}
    if hambre == 0 {
        return comidos
    }
    for plato := range Cocina(platos) {
        comidos = append(comidos, plato)
        if len(comidos) == hambre {
            break
        }
    }
    return comidos
}