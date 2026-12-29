package main

func Escrutinio(votos []string) map[string]int {
    var urna map[string]int
    for _, candidato := range votos {
        urna[candidato]++
    }
    return urna
}