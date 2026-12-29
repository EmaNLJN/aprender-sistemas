package main

func Esperar(parada <-chan string, paciencia time.Duration) string {
    select {
    case numero := <-parada:
        return "subo al " + numero
    case <-time.After(paciencia):
        return "me voy caminando"
    }
}