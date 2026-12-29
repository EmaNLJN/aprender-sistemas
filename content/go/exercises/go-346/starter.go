package main

func Escalar(renglon string, veces int) string {
    partes := strings.Fields(renglon)
    _, err := strconv.Atoi(partes[0])
    if err != nil {
        return renglon
    }
    // ¿Qué hay que guardar en partes[0]?
    return strings.Join(partes, " ")
}