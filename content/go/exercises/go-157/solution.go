package main

func HorasDeSol(sale int, llega int) int {
    cuenta := 0
    for hora := sale; hora < llega; hora++ {
        if hora >= 7 && hora < 19 {
            cuenta = cuenta + 1
        }
    }
    return cuenta
}