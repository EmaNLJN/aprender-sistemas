package main

type Ferreteria struct {
    Medidas []int
    Libres  [][]int
    Paginas int
}

func QueMedida(f *Ferreteria, largo int) int {
    for i, medida := range f.Medidas {
        if largo <= medida {
            return i
        }
    }
    return -1
}

func Pedir(f *Ferreteria, largo int) int {
    i := QueMedida(f, largo)
    if i == -1 {
        return -1
    }
    if len(f.Libres[i]) == 0 {
        for d := f.Paginas * 4096; d < (f.Paginas+1)*4096; d = d + f.Medidas[i] {
            f.Libres[i] = append(f.Libres[i], d)
        }
        f.Paginas++
    }
    direccion := f.Libres[i][0]
    f.Libres[i] = f.Libres[i][1:]
    return direccion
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