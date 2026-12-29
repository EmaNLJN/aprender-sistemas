package main

func CuentaRegresiva(desde int) iter.Seq[int] {
    return func(yield func(int) bool) {
        yield(desde)
    }
}