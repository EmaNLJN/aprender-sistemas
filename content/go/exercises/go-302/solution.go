package main

func MapaNuevo(kernel []int) []int {
    nueva := make([]int, len(kernel))
    for i := len(kernel) / 2; i < len(kernel); i++ {
        nueva[i] = kernel[i]
    }
    return nueva
}