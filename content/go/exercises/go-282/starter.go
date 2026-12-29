package main

func Correr(programas []string) string {
    pantalla := ""
    for _, programa := range programas {
        pantalla = pantalla + programa // ¿todo de una vez?
    }
    return pantalla
}