package main

func Combinaciones(precios []int, plata int) int {
    cuantas := 0
    for pizza := 0; pizza < 1<<len(precios); pizza++ {
        total := 0
        for i, precio := range precios {
            if pizza&(1<<i) != 0 {
                total = total + precio
            }
        }
        if total <= plata {
            cuantas++
        }
    }
    return cuantas
}