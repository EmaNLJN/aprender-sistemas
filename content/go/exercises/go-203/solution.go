package main

func EnComun(una string, otra string) int {
    i := 0
    for i < len(una) && i < len(otra) && una[i] == otra[i] {
        i = i + 1
    }
    return i
}