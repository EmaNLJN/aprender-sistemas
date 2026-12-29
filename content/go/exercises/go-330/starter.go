package main

func QuienAtiende(invitado []int, anfitrion []bool, pagina int) string {
    marco := invitado[pagina]
    if marco == -1 {
        return "invitado"
    }
    if !anfitrion[pagina] {
        return "anfitrión"
    }
    return "nadie"
}