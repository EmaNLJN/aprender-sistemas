package main

func Proximo(pantalla string) string {
    actual, err := strconv.Atoi(pantalla)
    if err != nil {
        return "Cerrado"
    }
    return "Turno " + string(actual+1)
}