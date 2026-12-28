package main

func Imprimir(avisos []string) []string {
    cola := []string{}
    impresos := []string{}
    for _, aviso := range avisos {
        if aviso == "imprimir" {
            impresos = append(impresos, cola[0])
            cola = cola[:len(cola)-1]
        } else {
            cola = append(cola, aviso)
        }
    }
    return impresos
}