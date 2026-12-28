package main

func Lavadas(avisos []string) []string {
    entrada := []string{}
    salida := []string{}
    lavadas := []string{}
    for _, aviso := range avisos {
        if aviso == "lavar" {
            // la mudanza va acá, si hace falta
            lavadas = append(lavadas, salida[len(salida)-1])
            salida = salida[:len(salida)-1]
        } else {
            entrada = append(entrada, aviso)
        }
    }
    return lavadas
}