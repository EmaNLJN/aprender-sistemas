package main

type Memoria struct {
    Marcos []string
    Usan   []int
    Libres []int
}

func Agregar(m *Memoria, mapa []int, pagina int, texto string) {
    marco := mapa[pagina]
    // ¿y si lo usa alguien más?
    m.Marcos[marco] = m.Marcos[marco] + texto
}

// Ya está hecha: una memoria con un solo marco usado, por dos programas. La usan las pruebas.
func Compartida(texto string) *Memoria {
    return &Memoria{Marcos: []string{texto, "", ""}, Usan: []int{2, 0, 0}, Libres: []int{1, 2}}
}