package main

func Jefas(persona int) int {
    jefas := 0
    for persona > 0 {
        persona = (persona - 1) / 2
        jefas = jefas + 1
    }
    return jefas
}