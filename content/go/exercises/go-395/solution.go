package main

func Confirmados(invitados []string, llamar func(string) bool) int {
    var grupo sync.WaitGroup
    vienen := make([]bool, len(invitados))
    for i, invitado := range invitados {
        grupo.Go(func() {
            vienen[i] = llamar(invitado)
        })
    }
    grupo.Wait()
    total := 0
    for _, viene := range vienen {
        if viene {
            total++
        }
    }
    return total
}

// Ya está hecha: cada llamada tarda un poquito. Los que dudan no vienen.
func Llamar(invitado string) bool {
    time.Sleep(20 * time.Millisecond)
    return !strings.HasSuffix(invitado, "?")
}