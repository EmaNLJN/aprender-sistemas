package main

func Escalar(renglon string, veces int) string {
    partes := strings.Fields(renglon)
    cantidad, err := strconv.Atoi(partes[0])
    if err != nil {
        return renglon
    }
    partes[0] = strconv.Itoa(cantidad * veces)
    return strings.Join(partes, " ")
}