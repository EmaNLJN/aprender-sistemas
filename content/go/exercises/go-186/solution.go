package main

func Anotar(agenda []string, nombre string) []string {
    lugar := 0
    for lugar < len(agenda) && agenda[lugar] != "" && agenda[lugar] != nombre {
        if nombre < agenda[lugar] {
            lugar = 2*lugar + 1
        } else {
            lugar = 2*lugar + 2
        }
    }
    for len(agenda) <= lugar {
        agenda = append(agenda, "")
    }
    agenda[lugar] = nombre
    return agenda
}