package main

func ParaEmpatar(rival *int, propio *int) int {
    if *rival > *propio {
        return *rival - *propio
    }
    return 0
}