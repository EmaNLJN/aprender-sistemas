package main

func Envejecer(historia []int, usada []bool) {
    for i := range historia {
        historia[i] = historia[i] >> 1
        if usada[i] {
            historia[i] = historia[i] | 128
        }
        usada[i] = false
    }
}