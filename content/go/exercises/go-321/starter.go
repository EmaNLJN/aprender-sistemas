package main

func Envejecer(historia []int, usada []bool) {
    for i := range historia {
        if usada[i] {
            historia[i]++ // ¿y lo que pasó hace mucho?
        }
    }
}