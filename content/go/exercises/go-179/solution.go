package main

func NoReparten(personas int) []int {
    quienes := []int{}
    for i := range personas {
        if 2*i+1 >= personas {
            quienes = append(quienes, i)
        }
    }
    return quienes
}