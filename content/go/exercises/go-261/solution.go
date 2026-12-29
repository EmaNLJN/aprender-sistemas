package main

func LeerPermisos(permisos int) string {
    grupo := "kernel"
    guarda := "programa"
    if permisos/128%2 == 0 {
        return "no existe"
    }
    if permisos/32%4 != 0 {
        grupo = "programas"
    }
    if permisos/8%2 == 0 {
        guarda = "datos"
    }
    return grupo + ": " + guarda
}