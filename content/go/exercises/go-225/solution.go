package main

func Barato(carta []int, plata int) *int {
    for i := range carta {
        if carta[i] <= plata {
            return &carta[i]
        }
    }
    return nil
}