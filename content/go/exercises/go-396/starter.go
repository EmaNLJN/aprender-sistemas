package main

func Esperar(parada <-chan string, paciencia time.Duration) string {
    time.Sleep(paciencia)
    return "me voy caminando"
}