package main

func OrdenPosible(pasos []int) bool {
    puestas := []int{}
    bien := true
    for _, paso := range pasos {
        if paso > 0 {
            puestas = append(puestas, paso)
        } else {
            if len(puestas) > 0 && puestas[len(puestas)-1] == -paso {
                puestas = puestas[:len(puestas)-1]
            } else {
                bien = false
            }
        }
    }
    return bien && len(puestas) == 0
}