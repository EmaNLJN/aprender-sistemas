package main

func PuedeUsar(persona int, autora int, permisos int, accion int) bool {
    if persona == 0 {
        return true
    }
    cifra := permisos % 10
    if persona == autora {
        cifra = permisos / 10
    }
    return cifra/accion%2 == 1
}