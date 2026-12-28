package main

func AvanzarCinta(cinta []string) []string {
    nueva := []string{}
    for i := 1; i < len(cinta); i++ {
        nueva = append(nueva, cinta[i])
    }
    return nueva
}