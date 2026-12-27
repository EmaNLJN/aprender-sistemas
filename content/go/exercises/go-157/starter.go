package main

func HorasDeSol(sale int, llega int) int {
    cuenta := 0
    for hora := sale; hora < llega; hora++ {
        cuenta = cuenta + 1
    }
    return cuenta
}