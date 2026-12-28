package main

func Despachar(avisos []string) []string {
    pedidos := []string{}
    listos := []string{}
    for _, aviso := range avisos {
        if aviso == "sale" {
            listos = append(listos, pedidos[0]) // ¿siempre el primero?
        } else {
            pedidos = append(pedidos, aviso)
        }
    }
    return listos
}