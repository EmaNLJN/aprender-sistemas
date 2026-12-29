package main

func Codificar(orden string, casillero int) int {
    nombres := []string{"parar", "traer", "sumar", "guardar"}
    if orden == nombres[0] {
        return 0
    }
    return casillero // ¿y qué hay que hacer?
}