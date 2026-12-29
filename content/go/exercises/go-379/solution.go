package main

func CuentaRegresiva(desde int) iter.Seq[int] {
    return func(yield func(int) bool) {
        for n := desde; n > 0; n-- {
            if !yield(n) {
                return
            }
        }
    }
}