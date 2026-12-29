package main

type Ferreteria struct {
    Medidas []int
    Libres  [][]int
    Paginas int
}

func QueMedida(f *Ferreteria, largo int) int {
    return -1
}

func Pedir(f *Ferreteria, largo int) int {
    return -1
}

// Ya está hecha: devuelve una caja al final de la fila de su medida.
func Soltar(f *Ferreteria, direccion int, largo int) {
    i := QueMedida(f, largo)
    if i != -1 {
        f.Libres[i] = append(f.Libres[i], direccion)
    }
}

// Ya está hecha: tres medidas, y ninguna caja todavía.
func Abrir() *Ferreteria {
    return &Ferreteria{Medidas: []int{16, 256, 1024}, Libres: [][]int{{}, {}, {}}}
}