package main

func OrdenPosible(pasos []int) bool {
    puestas := []int{}
    bien := true
    for _, paso := range pasos {
        if paso > 0 {
            puestas = append(puestas, paso)
        } else {
            puestas = puestas[:len(puestas)-1] // ¿y si no era esa?
        }
    }
    return bien && len(puestas) == 0
}