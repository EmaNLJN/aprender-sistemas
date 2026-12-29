package main

func Precios(negocios []string, preguntar func(string) int) []int {
    var grupo sync.WaitGroup
    precios := make([]int, len(negocios))
    for i, negocio := range negocios {
        grupo.Go(func() {
            precios[i] = preguntar(negocio)
        })
    }
    grupo.Wait()
    return precios
}

// Ya está hecha: contesta sólo cuando todos entraron a preguntar.
// Si pasa un rato y falta alguien, entrega 0.
func Mostrador(clientes int) func(string) int {
    adentro := make(chan bool, clientes)
    return func(negocio string) int {
        adentro <- true
        for range 20 {
            if len(adentro) == clientes {
                return len(negocio) * 100
            }
            time.Sleep(10 * time.Millisecond)
        }
        return 0
    }
}