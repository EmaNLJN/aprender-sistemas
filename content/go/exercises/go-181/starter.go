package main

func Abrir(carpetas []string) []string {
    abiertas := []string{}
    pila := []int{0}
    for len(pila) > 0 {
        lugar := pila[len(pila)-1]
        pila = pila[:len(pila)-1]
        abiertas = append(abiertas, carpetas[lugar]) // ¿y las de adentro?
    }
    return abiertas
}