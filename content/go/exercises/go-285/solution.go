package main

func Sacar(album int, figurita int) int {
    return album &^ (1 << figurita)
}