package main

func Correr(programas []string) string {
    pantalla := ""
    for len(programas) > 0 {
        programa := programas[0]
        programas = programas[1:]
        if programa != "" && programa[0:1] != "." {
            orden := programa[0:1]
            if orden == "+" {
                programas = append(programas, programa[1:])
            } else {
                pantalla = pantalla + orden
            }
            programas = append(programas, programa[1:])
        }
    }
    return pantalla
}