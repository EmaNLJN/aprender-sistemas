package main

func Codificar(orden string, casillero int) int {
    nombres := []string{"parar", "traer", "sumar", "guardar"}
    for accion, nombre := range nombres {
        if nombre == orden {
            return accion*16 + casillero
        }
    }
    return -1
}