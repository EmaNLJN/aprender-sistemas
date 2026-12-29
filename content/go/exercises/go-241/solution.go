package main

type Ventana struct {
    Numero  int
    Antes   *Ventana
    Despues *Ventana
}

type Escritorio struct {
    Primera *Ventana
    Ultima  *Ventana
}

func AlFrente(escritorio *Escritorio, v *Ventana) {
    if escritorio.Primera == v {
        return
    }
    v.Antes.Despues = v.Despues
    if v.Despues != nil {
        v.Despues.Antes = v.Antes
    } else {
        escritorio.Ultima = v.Antes
    }
    v.Antes = nil
    v.Despues = escritorio.Primera
    escritorio.Primera.Antes = v
    escritorio.Primera = v
}

// Ya están hechas: arman un escritorio y lo muestran en los dos sentidos. Las usan las pruebas.
// Orden frena en 20 ventanas, por si quedaron en círculo.
func Abrir(numeros []int) (*Escritorio, []*Ventana) {
    escritorio := &Escritorio{}
    ventanas := []*Ventana{}
    for _, numero := range numeros {
        v := &Ventana{Numero: numero, Antes: escritorio.Ultima}
        if escritorio.Ultima == nil {
            escritorio.Primera = v
        } else {
            escritorio.Ultima.Despues = v
        }
        escritorio.Ultima = v
        ventanas = append(ventanas, v)
    }
    return escritorio, ventanas
}

func Orden(escritorio *Escritorio) string {
    ida := []int{}
    for v := escritorio.Primera; v != nil && len(ida) < 20; v = v.Despues {
        ida = append(ida, v.Numero)
    }
    vuelta := []int{}
    for v := escritorio.Ultima; v != nil && len(vuelta) < 20; v = v.Antes {
        vuelta = append(vuelta, v.Numero)
    }
    return fmt.Sprint(ida, vuelta)
}