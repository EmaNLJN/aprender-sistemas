package main

type Vagon struct {
    Numero   int
    Adelante *Vagon
    Atras    *Vagon
}

func Desenganchar(vagon *Vagon) {
    if vagon.Adelante != nil {
        vagon.Adelante.Atras = vagon.Atras
    }
    if vagon.Atras != nil {
        vagon.Atras.Adelante = vagon.Adelante
    }
    vagon.Adelante = nil
    vagon.Atras = nil
}

// Ya están hechas: recorren el tren en los dos sentidos. Las usan las pruebas.
// Frenan en 20 vagones, por si el tren quedó en círculo.
func HaciaAtras(vagon *Vagon) []int {
    numeros := []int{}
    for v := vagon; v != nil && len(numeros) < 20; v = v.Atras {
        numeros = append(numeros, v.Numero)
    }
    return numeros
}

func HaciaAdelante(vagon *Vagon) []int {
    numeros := []int{}
    for v := vagon; v != nil && len(numeros) < 20; v = v.Adelante {
        numeros = append(numeros, v.Numero)
    }
    return numeros
}

// Ya está hecha: arma un tren, y entrega la dirección de cada vagón. La usan las pruebas.
func Tren(numeros []int) []*Vagon {
    vagones := []*Vagon{}
    for i, numero := range numeros {
        v := &Vagon{Numero: numero}
        if i > 0 {
            v.Adelante = vagones[i-1]
            vagones[i-1].Atras = v
        }
        vagones = append(vagones, v)
    }
    return vagones
}