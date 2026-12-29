package main

func Sobran(figuritas []int) int {
    tengo := map[int]int{}
    for _, numero := range figuritas {
        tengo[numero]++
    }
    sobran := 0
    for _, cantidad := range tengo {
        sobran = sobran + cantidad // ¿todas?
    }
    return sobran
}