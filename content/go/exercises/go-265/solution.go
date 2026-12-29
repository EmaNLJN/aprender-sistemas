package main

type Kernel struct {
    Timbres bool
    Cola    []int
}

func AnotarTecla(k *Kernel, tecla int) bool {
    k.Timbres = false
    if len(k.Cola) == 4 {
        k.Timbres = true
        return false
    }
    k.Cola = append(k.Cola, tecla)
    k.Timbres = true
    return true
}