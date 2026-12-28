package main

func LavaLosPlatos(ronda []string, pases int) string {
    cola := ronda
    for len(cola) > 1 {
        for range pases {
            cola = append(cola, cola[0])
            cola = cola[1:]
        }
        cola = cola[1:]
    }
    return cola[0]
}