package main

func ConTimbres(ordenes []string, timbres []int) []string {
    hechas := []string{}
    for lugar, orden := range ordenes {
        hechas = append(hechas, orden)
        for _, timbre := range timbres {
            if timbre == lugar {
                hechas = append(hechas, "atender")
            }
        }
    }
    return hechas
}