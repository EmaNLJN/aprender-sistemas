package main

func Colar(cinta iter.Seq[int], regla func(int) bool) iter.Seq[int] {
    return func(yield func(int) bool) {
        for valor := range cinta {
            if regla(valor) {
                if !yield(valor) {
                    return
                }
            }
        }
    }
}