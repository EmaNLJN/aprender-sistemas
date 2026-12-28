package main

func Despachar(avisos []string) []string {
    pedidos := []string{}
    proximo := 0
    listos := []string{}
    for _, aviso := range avisos {
        if aviso == "sale" {
            listos = append(listos, pedidos[proximo])
            proximo = proximo + 1
        } else {
            pedidos = append(pedidos, aviso)
        }
    }
    return listos
}