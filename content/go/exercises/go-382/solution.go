package main

func Llenar(cinta iter.Seq[int], vasos int) iter.Seq[int] {
    return func(yield func(int) bool) {
        if vasos <= 0 {
            return
        }
        llenos := 0
        for gota := range cinta {
            if !yield(gota) {
                return
            }
            llenos++
            if llenos == vasos {
                return
            }
        }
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