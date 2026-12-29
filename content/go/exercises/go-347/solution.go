package main

func ASegundos(texto string) int {
    total := 0
    for _, parte := range strings.Split(texto, ":") {
        numero, err := strconv.Atoi(parte)
        if err != nil {
            return -1
        }
        total = total*60 + numero
    }
    return total
}

func ATexto(segundos int) string {
    return fmt.Sprintf("%d:%02d:%02d", segundos/3600, segundos/60%60, segundos%60)
}