package main

func Llenar(cinta iter.Seq[int], vasos int) iter.Seq[int] {
    return func(yield func(int) bool) {
    }
}

// Ya está hecha: entrega 1, 2, 3, 4… y no termina nunca.
func Canilla() iter.Seq[int] {
    return func(yield func(int) bool) {
        gota := 1
        for yield(gota) {
            gota++
        }
    }
}