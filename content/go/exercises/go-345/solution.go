package main

func Proximo(pantalla string) string {
    actual, err := strconv.Atoi(pantalla)
    if err != nil {
        return "Cerrado"
    }
    return "Turno " + strconv.Itoa(actual+1)
}