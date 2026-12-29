package main

func Valor(cables string) int {
    valor := 0
    for i := 0; i < len(cables); i++ {
        valor = valor << 1
        if cables[i:i+1] == "1" {
            valor = valor | 1
        }
    }
    return valor
}