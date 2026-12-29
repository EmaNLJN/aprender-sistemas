package main

func ASegundos(texto string) int {
    total := 0
    for _, parte := range strings.Split(texto, ":") {
        numero, _ := strconv.Atoi(parte)
        total = total + numero
    }
    return total
}

func ATexto(segundos int) string {
    return fmt.Sprintf("%d", segundos)
}