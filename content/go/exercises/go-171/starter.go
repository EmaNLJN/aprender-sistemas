package main

func LavaLosPlatos(ronda []string, pases int) string {
    cola := ronda
    for len(cola) > 1 {
        cola = cola[:1] // ¿y los pases?
    }
    return cola[0]
}