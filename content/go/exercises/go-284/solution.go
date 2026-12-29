package main

func Pegar(album int, figurita int) int {
    return album | 1<<figurita
}

func LaTiene(album int, figurita int) bool {
    return album&(1<<figurita) != 0
}