package main

func EnCual(empieza []string, buscado string) int {
    i := 0
    for i < len(empieza) && empieza[i] <= buscado {
        i = i + 1
    }
    return i
}