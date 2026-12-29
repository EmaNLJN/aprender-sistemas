package main

func QuienAtiende(invitado []int, anfitrion []bool, pagina int) string {
    marco := invitado[pagina]
    if marco == -1 {
        return "invitado"
    }
    if !anfitrion[marco] {
        return "anfitrión"
    }
    return "nadie"
}