package main

type Mapa struct {
    Indice []int
    Tablas [][]int
}

func Soltar(m *Mapa, pagina int) {
    cual := m.Indice[pagina>>2]
    if cual == -1 {
        return
    }
    m.Tablas[cual][pagina&3] = 0
    if Vacia(m.Tablas[cual]) {
        m.Indice[pagina>>2] = -1
    }
}

// Ya está hecha: true si a la tabla no le queda ningún renglón en uso.
func Vacia(tabla []int) bool {
    for _, marco := range tabla {
        if marco != 0 {
            return false
        }
    }
    return true
}

// Ya está hecha: un mapa con dos tablas de cuatro renglones. La usan las pruebas.
func MapaDePrueba() *Mapa {
    return &Mapa{Indice: []int{1, 0, -1}, Tablas: [][]int{{5, 0, 0, 0}, {7, 9, 0, 0}}}
}

// Ya está hecha: entrega el marco de una página, o 0 si no está.
func MarcoEn(m *Mapa, pagina int) int {
    tabla := m.Indice[pagina>>2]
    if tabla == -1 {
        return 0
    }
    return m.Tablas[tabla][pagina&3]
}