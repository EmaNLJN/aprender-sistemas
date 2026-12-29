package main

func ALaVez(uno func() int, otro func() int) int {
    respuesta := make(chan int)
    go func() { respuesta <- uno() }()
    mio := otro()
    return <-respuesta + mio
}

// Ya está hecha: dos amigos que se tienen que encontrar.
// Cada uno espera al otro medio segundo, y si no viene, entrega 0.
func Amigos() (func() int, func() int) {
    abrazo := make(chan bool)
    uno := func() int {
        select {
        case abrazo <- true:
            return 10
        case <-time.After(500 * time.Millisecond):
            return 0
        }
    }
    otro := func() int {
        select {
        case <-abrazo:
            return 7
        case <-time.After(500 * time.Millisecond):
            return 0
        }
    }
    return uno, otro
}