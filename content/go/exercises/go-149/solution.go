package main

func Suspendido(jugadores int, llueve bool) bool {
    return jugadores < 7 || llueve
}