package main

type Memoria struct {
    Mapa      []int
    Recordado []int
}

// Entrega el marco de una página. La primera vez mira el mapa, y después se acuerda.
func Ubicar(m *Memoria, pagina int) int {
    if m.Recordado[pagina] == -1 {
        m.Recordado[pagina] = m.Mapa[pagina]
    }
    return m.Recordado[pagina]
}

func Mudar(m *Memoria, pagina int, marco int) {
    m.Mapa[pagina] = marco
    m.Recordado[pagina] = -1
}