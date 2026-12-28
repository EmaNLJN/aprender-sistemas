package main

func Abrir(carpetas []string) []string {
    abiertas := []string{}
    pila := []int{0}
    for len(pila) > 0 {
        lugar := pila[len(pila)-1]
        pila = pila[:len(pila)-1]
        if lugar < len(carpetas) && carpetas[lugar] != "" {
            abiertas = append(abiertas, carpetas[lugar])
            pila = append(pila, 2*lugar+2)
            pila = append(pila, 2*lugar+1)
        }
    }
    return abiertas
}