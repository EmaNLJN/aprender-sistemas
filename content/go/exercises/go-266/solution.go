package main

func Fallar(corriendo []string, actual int, ring int) []string {
    if ring == 0 {
        return []string{}
    }
    siguen := []string{}
    for lugar, programa := range corriendo {
        if lugar != actual {
            siguen = append(siguen, programa)
        }
    }
    return siguen
}