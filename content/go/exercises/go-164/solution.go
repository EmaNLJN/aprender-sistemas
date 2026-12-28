package main

func Pagina(toques []string) string {
    historial := []string{}
    for _, toque := range toques {
        if toque == "atrás" {
            historial = historial[:len(historial)-1]
        } else {
            historial = append(historial, toque)
        }
    }
    return historial[len(historial)-1]
}