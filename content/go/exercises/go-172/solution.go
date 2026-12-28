package main

func Lavadas(avisos []string) []string {
    entrada := []string{}
    salida := []string{}
    lavadas := []string{}
    for _, aviso := range avisos {
        if aviso == "lavar" {
            if len(salida) == 0 {
                for len(entrada) > 0 {
                    salida = append(salida, entrada[len(entrada)-1])
                    entrada = entrada[:len(entrada)-1]
                }
            }
            lavadas = append(lavadas, salida[len(salida)-1])
            salida = salida[:len(salida)-1]
        } else {
            entrada = append(entrada, aviso)
        }
    }
    return lavadas
}