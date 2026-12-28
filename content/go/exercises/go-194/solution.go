package main

func Pestana(nombres []string, pestanas []int, buscado string) int {
    i := 0
    for i+1 < len(pestanas) && nombres[pestanas[i+1]] <= buscado {
        i = i + 1
    }
    return pestanas[i]
}