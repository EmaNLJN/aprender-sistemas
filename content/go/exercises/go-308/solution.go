package main

func PermisosDe(parte string) int {
    switch parte {
    case "código":
        return 5
    case "textos":
        return 4
    case "datos", "pila":
        return 6
    }
    return 0
}