package main

func Vaquita(meta int, aportes ...int) string {
    juntado := 0
    for _, aporte := range aportes {
        juntado = juntado + aporte
    }
    if juntado >= meta {
        return "¡llegamos!"
    }
    return fmt.Sprintf("faltan %d", meta-juntado)
}