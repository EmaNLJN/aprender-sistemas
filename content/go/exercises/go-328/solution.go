package main

func DeVerdad(maquina int, tamano int, casillero int) int {
    if casillero < 0 || casillero >= tamano {
        return -1
    }
    return maquina*tamano + casillero
}